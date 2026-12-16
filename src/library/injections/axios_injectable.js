(() => {

  const windowOrigin = window.origin || '*';

  const msgResolvers = new Map();

  /** Time to wait for the request verifier reply before the request goes unchecked */
  const VERIFY_TIMEOUT_MS = 3000;

  const kcsApisToVerify = new Set([
    // 'api_port/port',
    'api_req_map/start',
    'api_req_mission/start',
    'api_req_kousyou/destroyship',
    'api_req_kaisou/powerup',
  ]);

  const interceptors = {
    kcsverify: {
      config: 'rv_enabled',
      type: 'request',
      resolveHandler: kcsResolveHandler,
    },
    kcsapi: {
      config: 'pan_host',
      type: 'response',
      /** @param {string} value - pan_host; on for every host but DevTools */
      isEnabled: (value) => !!value && value !== 'devtools',
      resolveHandler: kcsapiResolveHandler,
      rejectHandler: kcsapiRejectHandler,
    },
    // apiretry: {
    //   config: 'apiretry_enhancer',
    //   type: 'response',
    //   resolveHandler: (response) => response,
    //   rejectHandler: retryRejectHandler,
    // },
  };

  let axios;

  //#region helper

  function parseApi(url) {
    const basePath = '/kcsapi/';
    const baseIndex = url.indexOf(basePath);
    const res = baseIndex > -1 ? url.substring(baseIndex + basePath.length) : "";
    return res;
  }

  function parseBody(body) {
    if (typeof body === 'string') {
      try {
        const params = new URLSearchParams(body);
        return Object.fromEntries(params.entries());
      } catch (err) {
        console.warn('Parsing search params data', err, body);
        return {};
      }
    } else if (body instanceof FormData) {
      const obj = {};
      for (const [key, value] of body.entries()) {
        obj[key] = value;
      }
      return obj;
    }
    console.warn('Unknown request payload type', body);
    return {};
  }

  //#endregion

  //#region message

  function postMsg(data) {
    return new Promise((resolve) => {
      const id = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      msgResolvers.set(id, resolve);
      // No host panel to answer: let the request go unchecked, never hang the game
      setTimeout(() => {
        if (!msgResolvers.has(id)) {
          return;
        }
        msgResolvers.delete(id);
        console.warn('No request verifier reply, request not checked', data.url);
        resolve(null);
      }, VERIFY_TIMEOUT_MS);
      window.postMessage({
        id,
        type: 'KCS_REQ_VERIFY:REQ',
        data,
      }, windowOrigin);
    });
  }

  window.addEventListener('message', (event) => {
    const data = event.data;
    // console.debug(data);
    if (!data || !data.type) {
      return;
    }

    if (data.type === 'AXIOS_INT_CONFIG:CHANGE' && data.config) {
      toggleInterceptorBy(data.config);
      return;
    }

    if (data.type === 'KCS_REQ_VERIFY:RES' && data.id) {
      const resolver = msgResolvers.get(data.id);
      if (!resolver) {
        return;
      }

      resolver(data);
      msgResolvers.delete(data.id);
    }
  });

  //#endregion

  //#region axios

  //#region handler

  function kcsResolveHandler(config) {
    // console.debug(config);
    const method = config.method.toUpperCase();
    if (method === 'POST') {
      const api = parseApi(config.url);
      // console.debug(api);
      if (kcsApisToVerify.has(api)) {
        const body = parseBody(config.data);
        // console.debug(body);
        return postMsg({ method, url: api, body })
          .then((result) => {
            if (result && result.data && result.data.shouldConfirm) {
              if (!confirm(result.data.message)) {
                throw new axios.Cancel('Request blocked by user');
              }
            }
            return config;
          })
          .catch((error) => {
            if (axios.isCancel(error)) {
              throw error;
            }
            console.error(error);
            return config;
          });
      }
    }
    return config;
  }

  /**
   * Post an API reply to the content script, for a panel without DevTools.
   * @param {Object} config - the axios request config
   * @param {Object} reply - status, statusText, headers and body of the reply
   */
  function postKcsapi(config, reply) {
    const requestBody = typeof config.data === 'string'
      ? config.data
      : new URLSearchParams(parseBody(config.data)).toString();
    const headers = Object.keys(reply.headers || {}).map((name) => ({
      name,
      value: String(reply.headers[name]),
    }));
    window.postMessage({
      type: 'KCSAPI:RES',
      url: new URL(config.url, window.location.href).href,
      method: (config.method || 'post').toUpperCase(),
      requestBody,
      status: reply.status,
      statusText: reply.statusText,
      headers,
      body: reply.body,
    }, windowOrigin);
  }

  /**
   * Post a game API reply for a panel without DevTools.
   * @param {Object} response - the axios response
   * @returns {Object} the same response, unchanged
   */
  function kcsapiResolveHandler(response) {
    const config = response.config || {};
    if (!parseApi(config.url || '')) {
      return response;
    }
    try {
      postKcsapi(config, {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
        body: typeof response.data === 'string'
          ? response.data
          : 'svdata=' + JSON.stringify(response.data),
      });
    } catch (err) {
      console.warn('Posting API reply', err);
    }
    return response;
  }

  /**
   * Post a failed game API call (an empty body) for a panel without DevTools.
   * @param {Error} error - the axios error, with config and response when present
   * @returns {Promise} a rejected promise with the same error
   */
  function kcsapiRejectHandler(error) {
    const config = error.config || {};
    if (!parseApi(config.url || '')) {
      return Promise.reject(error);
    }
    const response = error.response || {};
    try {
      postKcsapi(config, {
        status: response.status || 0,
        statusText: response.statusText || error.message,
        headers: response.headers,
        body: '',
      });
    } catch (err) {
      console.warn('Posting API error', err);
    }
    return Promise.reject(error);
  }

  //#endregion

  //#region common

  function useInterceptor(name) {
    const entry = interceptors[name];
    if (axios && entry && entry.resolveHandler && entry.activeId === undefined) {
      const args = entry.rejectHandler === undefined
        ? [entry.resolveHandler]
        : [entry.resolveHandler, entry.rejectHandler];
      entry.activeId = axios.interceptors[entry.type].use(...args);
      console.log('Axios interceptor use:', name);
    }
  }

  function ejectInterceptor(name) {
    const entry = interceptors[name];
    if (axios && entry && entry.activeId !== undefined) {
      axios.interceptors[entry.type].eject(entry.activeId);
      entry.activeId = undefined;
      console.log('Axios interceptor eject:', name);
    }
  }

  function toggleInterceptorBy(config) {
    if (config == null || typeof config !== 'object') {
      return;
    }
    Object.keys(interceptors).forEach((name) => {
      const entry = interceptors[name];
      if (entry.config in config) {
        const isEnabled = entry.isEnabled
          ? entry.isEnabled(config[entry.config])
          : !!config[entry.config];
        if (isEnabled) {
          useInterceptor(name);
        } else {
          ejectInterceptor(name);
        }
      }
    });
  }

  //#endregion

  function findAxios() {
    axios = window.axios;

    if (!axios) {
      setTimeout(findAxios, 1000);
      return;
    }

    const handleMsgOnce = (event) => {
      if (event.data && event.data.type === 'AXIOS_INT_CONFIG:DATA') {
        window.removeEventListener('message', handleMsgOnce);
        toggleInterceptorBy(event.data.config);
      }
    };

    window.addEventListener('message', handleMsgOnce);
    window.postMessage({ type: 'AXIOS_INT_CONFIG:GET' }, windowOrigin);
  }

  findAxios();

  //#endregion

})();
