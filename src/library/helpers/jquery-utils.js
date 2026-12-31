/**
 * KC3改 extended utilities for jquery & jquery-ui, so must be loaded after jquery.
 */
(() => {
  "use strict";

  // #region COMPATIBILITY

  (($) => {
    /**
     * Removed in jQuery 4, still used by croppie and bootstrap-slider.
     * @param {*} obj - value to check
     * @returns {boolean} true if `obj` is a function
     */
    $.isFunction = (obj) => typeof obj === "function";

    /**
     * Removed in jQuery 4, still used by the SR1 fleet tab.
     * @param {*} [text] - value to trim
     * @returns {string} trimmed text, "" for null and undefined
     */
    $.trim = (text) => String(text ?? "").trim();

    // jQuery UI has its own slider, so bootstrap-slider only adds `bootstrapSlider`
    if ($.fn.bootstrapSlider) {
      $.fn.slider = $.fn.bootstrapSlider;
    }

    /**
     * Default display values by tag name, see `$.fn.show` below.
     * @type {Object<string, string>}
     */
    const defaultDisplays = {};

    /**
     * Get the display value that the browser gives to a tag.
     * @param {string} tag - tag name
     * @returns {string} display value, like "block" or "inline"
     */
    const getDefaultDisplay = (tag) => {
      if (!defaultDisplays[tag]) {
        const el = $(document.createElement(tag)).appendTo(document.body);
        const display = el.css("display");
        el.remove();
        defaultDisplays[tag] = display === "none" ? "block" : display;
      }
      return defaultDisplays[tag];
    };

    const originalShow = $.fn.show;

    /**
     * Since jQuery 3, `show()` on an element outside the page keeps it hidden when
     * the CSS has `display: none`. Panel themes show parts of a box before they
     * append it, so set the display value like jQuery 2 did.
     * @param {...*} args - same as the jQuery method
     * @returns {jQuery} this
     */
    $.fn.show = function (...args) {
      const result = originalShow.apply(this, args);
      if (args.length) {
        return result;
      }
      return this.each(function () {
        if (this.style && !this.style.display && !this.isConnected) {
          this.style.display = getDefaultDisplay(this.nodeName);
        }
      });
    };
  })(jQuery);

  // #endregion

  // #region EVENTS

  (($) => {
    // AOP around the dispatcher for any exception thrown from event handlers
    const originalEventDispatch = $.event.dispatch;
    $.event.dispatch = function () {
      try {
        originalEventDispatch.apply(this, arguments);
      } catch (error) {
        console.error("Uncaught event", error, this);
        throw error;
      }
    };
  })(jQuery);

  // #endregion

  // #region DISPLAY

  (($) => {
    /**
     * Set display without reading the computed style, unlike show()/hide().
     * @param {boolean} visible - false hides, true sets `display`
     * @param {string} [display=""] - the display value to set; "" restores the CSS value
     * @returns {jQuery} this
     */
    $.fn.toggleDisplay = function (visible, display = "") {
      return this.css("display", visible ? display : "none");
    };
  })(jQuery);

  // #endregion

  // #region TOOLTIP

  (($) => {
    /**
     * jQuery UI tooltip options that look like the native tooltip.
     */
    const nativeTooltipOptions = {
      position: { my: "left top", at: "left+25 bottom", collision: "flipfit" },
      items: "[title],[titlealt]",
      content: function () {
        // Default escaping not used, keep html, simulate native one
        return ($(this).attr("title") || $(this).attr("titlealt") || "")
          .replace(/\n/g, "<br/>")
          .replace(/\t/g, "&emsp;&emsp;");
      },
    };

    /**
     * Delay in ms before async content opens the tooltip, so the element highlight paints first.
     */
    const tooltipHoverDelay = 150;

    /**
     * Send the tooltip content after `tooltipHoverDelay`.
     * Skips the open when the element was removed during the delay (a page change).
     * @param {jQuery} el - the tooltip element
     * @param {Function} response - the jQuery UI content callback
     * @param {string} html - the tooltip content
     */
    const respondLater = (el, response, html) => setTimeout(() => {
      if (el[0] && el[0].isConnected) {
        response(html);
      }
    }, tooltipHoverDelay);

    /**
     * Tooltip content option: runs the `tooltipBuild` function of the element on show,
     * or uses its `titlealt` / `title` text. Newlines and tabs become HTML.
     * @param {Function} [response] - the jQuery UI content callback; without it, returns the HTML
     * @returns {string|undefined} the HTML when no callback is given
     */
    $.lazyTooltipContent = function (response) {
      const el = $(this);
      // The builder lives on the element, jQuery data is removed when
      // a cached list row is cleared and then used again.
      const build = (el[0] && el[0].tooltipBuild) || el.data("tooltipBuild");
      const source = build ? build() : (el.attr("titlealt") || el.attr("title") || "");
      const html = source
        .replace(/\n/g, "<br/>")
        .replace(/\t/g, "&emsp;&emsp;");
      if (typeof response !== "function") {
        return html;
      }
      respondLater(el, response, html);
    };

    /**
     * Same as `$.lazyTooltipContent`, but keeps the builder output as HTML.
     * @param {Function} [response] - the jQuery UI content callback; without it, returns the HTML
     * @returns {string|undefined} the HTML when no callback is given
     */
    $.lazyTooltipContentRaw = function (response) {
      const el = $(this);
      const build = (el[0] && el[0].tooltipBuild) || el.data("tooltipBuild");
      const html = build ? build() : "";
      if (typeof response !== "function") {
        return html;
      }
      respondLater(el, response, html);
    };

    /**
     * Create a tooltip only when the element has none, so no duplicate instance is made.
     * @param {Object} [opts] - jQuery UI tooltip options
     * @param {boolean} [isExtendDefault=true] - merge `opts` into the native-like options
     * @returns {jQuery} this
     */
    $.fn.lazyInitTooltip = function (opts, isExtendDefault = true) {
      if (typeof this.tooltip("instance") === "undefined") {
        this.tooltip(isExtendDefault
          ? $.extend(true, {}, nativeTooltipOptions, opts)
          : opts || nativeTooltipOptions
        );
      }
      return this;
    };

    /**
     * Register a heavy content builder that runs on first show only.
     * The builder is stored on the element, where `$.lazyTooltipContent` reads it.
     * @param {Function} build - returns the tooltip content
     * @param {Object} [opts] - jQuery UI tooltip options
     * @returns {jQuery} this
     */
    $.fn.lazyTooltip = function (build, opts) {
      const options = $.extend({ content: $.lazyTooltipContent }, opts);
      return this
        .attr("titlealt", "")
        .data("tooltipBuild", build)
        .each(function () {
          const instance = $(this).tooltip("instance");
          if (instance) {
            // Keep an instance created by the panel setup, but swap its content.
            instance.option("content", options.content);
          } else {
            $(this).tooltip($.extend(true, {}, nativeTooltipOptions, options));
          }
        });
    };

    /**
     * Create native-like tooltips for the children of the element that have a `title`.
     * @returns {jQuery} this
     */
    $.fn.createChildrenTooltips = function () {
      $.each($("[title]:not([disabled])", this), function (_, el) {
        $(el).lazyInitTooltip();
      });
      return this;
    };

    /**
     * Close the open tooltips of the children of the element.
     * @returns {jQuery} this
     */
    $.fn.hideChildrenTooltips = function () {
      $.each($("[title]:not([disabled]),[titlealt]:not([disabled])", this), function (_, el) {
        if (typeof $(el).tooltip("instance") !== "undefined") {
          $(el).tooltip("close");
        }
      });
      return this;
    };

    /**
     * Call a tooltip method on each element of the set that has a tooltip.
     * `.tooltip("instance")` alone checks only the first element of a set.
     * @param {string} method - a jQuery UI tooltip method, such as "destroy", "open" or "close"
     * @returns {jQuery} this
     */
    $.fn.tooltipIfAny = function (method) {
      return this.each(function () {
        if ($(this).tooltip("instance")) {
          $(this).tooltip(method);
        }
      });
    };
  })(jQuery);

  // #endregion

  // #region THROTTLE

  /**
   * Simulate throttle/debounce func like the ones in lodash
   * docs see: https://github.com/cowboy/jquery-throttle-debounce
   * note: not actually depend on jQuery, just bind them to $
   */
  (function ($) {
    var jq_throttle = function (delay, no_trailing, callback, this_obj, debounce_mode) {
      var timeout_id, last_exec = 0;
      if (typeof no_trailing !== 'boolean') {
        debounce_mode = callback;
        callback = no_trailing;
        no_trailing = undefined;
      }
      function wrapper() {
        var self = this || this_obj;
        var args = arguments;
        var elapsed = Date.now() - last_exec;
        function exec() {
          last_exec = Date.now();
          callback.apply(self, args);
        }
        function clear() {
          timeout_id = undefined;
        }
        if (debounce_mode && !timeout_id) {
          exec();
        }
        if (timeout_id) {
          clearTimeout(timeout_id);
        }
        if (debounce_mode === undefined && elapsed > delay) {
          exec();
        } else if (no_trailing !== true) {
          timeout_id = setTimeout(debounce_mode ? clear : exec, debounce_mode === undefined ? delay - elapsed : delay);
        }
      }
      if ($.guid) {
        wrapper.guid = callback.guid = callback.guid || $.guid++;
      }
      return wrapper;
    };
    $.throttle = jq_throttle;
    $.debounce = function (delay, at_begin, callback, this_obj) {
      return callback === undefined
        ? jq_throttle(delay, at_begin, false)
        : jq_throttle(delay, callback, at_begin !== false, this_obj);
    };
  }(jQuery));

  // #endregion

  // #region LAZY IMAGES

  /**
   * jQuery Unveil
   * A very lightweight jQuery plugin to lazy load images
   * https://luis-almeida.github.com/unveil
   *
   * Licensed under the MIT license.
   * Copyright 2013 Luís Almeida
   * https://github.com/luis-almeida
   *
   * with some modifications for working on a div container instead of window
   */
  (function ($) {
    $.fn.unveil = function (container, threshold, callback) {
      var $w = $(window),
        $con = $(container) || $w,
        th = threshold || 0,
        attrib = "data-src",
        images = this,
        loaded;
      this.one("unveil", function () {
        var source = this.getAttribute(attrib);
        source = source || this.getAttribute("data-src");
        if (source) {
          this.setAttribute("src", source);
          if (typeof callback === "function") callback.call(this);
        }
      });

      function unveil() {
        var inview = images.filter(function () {
          var $e = $(this);
          if ($e.is(":hidden")) return;
          var wt = $con.scrollTop(),
            wb = wt + $con.height(),
            et = wt + $e.offset().top - $con.offset().top,
            eb = et + $e.height();
          return eb >= wt - th && et <= wb + th;
        });
        loaded = inview.trigger("unveil");
        images = images.not(loaded);
      }

      $con.on("scroll.unveil resize.unveil lookup.unveil", unveil);
      unveil();
      return this;
    };
  }(jQuery));

  // #endregion

  // #region VISIBILITY

  /**
   * jQuery Visible/Unvisible plugin, v2.0.3 modded
   * Copyright (c) 2017-2018 Dmitry Zavodnikov.
   * Licensed under the MIT License.
   *
   * By using DOM `Mutation Observer API` (chrome m18),
   * binds some event functions to an element like `$.fn.on()`,
   * triggered on some kind of changes (here visibility) occurred on the element.
   *
   * Alt full ver: https://github.com/kapetan/jquery-observe
   */
  (function ($) {
    var BECAME_VISIBLE_MESSAGE   = 'visible';
    var BECAME_UNVISIBLE_MESSAGE = 'invisible';
    var unvisibleSet = [];

    function isVisible(element) {
      return $(element).is(':visible');
    }
    function inUnvisibleSet(element) {
      return unvisibleSet.indexOf(element) !== -1;
    }
    function isElement(element) {
      return element.nodeType === 1;
    }
    function addToUnvisibleSet(element) {
      if (!inUnvisibleSet(element) && isElement(element)) {
        unvisibleSet.push(element);
      }
    }
    function removeFromUnvisibleSet(element) {
      var idx = unvisibleSet.indexOf(element);
      if (idx != -1) {
        unvisibleSet.splice(idx, 1);
      }
    }
    function initUnvisibleSet(element) {
      element.childNodes.forEach(function(child) {
        if (!isVisible(child)) {
          sendMessage(child, BECAME_UNVISIBLE_MESSAGE);
          addToUnvisibleSet(child);
        } else {
          sendMessage(child, BECAME_VISIBLE_MESSAGE);
          initUnvisibleSet(child);
        }
      });
    }
    function sendMessage(element, msg) {
      $(element).trigger(msg);
    }
    function sendTreeMessage(element, msg) {
      sendMessage(element, msg);
      element.childNodes.forEach(function(child) {
        sendTreeMessage(child, msg);
      });
    }
    function becameVisible(element) {
      removeFromUnvisibleSet(element);
      sendTreeMessage(element, BECAME_VISIBLE_MESSAGE);
    }
    function becameUnvisible(element) {
      addToUnvisibleSet(element);
      sendTreeMessage(element, BECAME_UNVISIBLE_MESSAGE);
    }

    function bindVisibleUnvisible() {
      // Select the target element
      var target = $('body').get(0);
      // Choose browser-specific MutationObserver
      var MutationObserver = window.MutationObserver || window.WebKitMutationObserver || window.MozMutationObserver;

      // Create an observer instance
      var observer = new MutationObserver(function(mutations) {
        mutations.map(function(mutation) {
          return mutation.target;
        }).forEach(function(element) {
          if (inUnvisibleSet(element)) {
            if (isVisible(element)) {
              becameVisible(element);
            }
          } else {
            if (!isVisible(element)) {
              becameUnvisible(element);
            }
          }
        });
      });

      // Configuration of the observer
      var config = {
        childList:              false,
        attributes:             true,
        characterData:          false,
        subtree:                true,
        attributeOldValue:      false,
        characterDataOldValue:  false,
        attributeFilter:        ['class', 'style']
      };
      // Pass in the target element, as well as the observer options
      observer.observe(target, config);
    }

    $.bindVisibleObserver = function() {
      initUnvisibleSet($('body').get(0));
      bindVisibleUnvisible();
    };
  }(jQuery));

  // #endregion

})();
