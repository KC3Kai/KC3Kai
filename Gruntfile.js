/**
 * Build and test tool chain.
 *
 * Commands (see the COMMANDS region at the end):
 * - `grunt test-src`: check the source with ESLint and jsonlint
 * - `grunt test-unit`: run the unit tests
 * - `grunt local`: development build, keeps the console logs and does not minify the scripts
 * - `grunt build`: release build for Chrome
 * - `grunt firefox`: release build for Firefox, as an .xpi file
 * - `grunt webstore`: zip the release build and upload it to the Chrome Web Store
 *
 * Folders:
 * - `build/tmp/`: copy of `src/`, without images and sounds, that the build steps change
 * - `build/release/`: result of the build
 * - `build/testenv/`: copy of `src/` and `tests/` for the unit tests
 */
const fs = require('fs');
const path = require('path');

module.exports = (grunt) => {
  // Loads every grunt-* package of package.json
  require('load-grunt-tasks')(grunt);

  /** PIXI.js from cdnjs, which map markers (SR1 and SR2) loads at run time; same file as the pixi.js dev dependency */
  const PIXI_CDN_URL = 'https://cdnjs.cloudflare.com/ajax/libs/pixi.js/4.8.8/pixi.min.js';

  /** Number of processes that the uglify_parallel step starts */
  const UGLIFY_PARTS = 4;

  /** Number of images that the compress_images step compresses at the same time: Node has 4 threads for this */
  const COMPRESS_IMAGES_PARTS = 4;

  /** Oldest browser that must read the styles of the release: the cssmin step makes newer CSS, such as nested rules, older */
  const CSS_TARGET = 'chrome107';

  /** Steps of the release build, shared by the Chrome and Firefox packages */
  const BUILD_TASKS = [
    // Start from a clean copy of the source
    'clean:tmp',
    'clean:release',
    'copy:tmpsrc',
    'copy:statics',
    'copy:seasonal',

    // Scripts, styles and pages
    'removelogging',
    'string-replace:devtooltitle',
    'eslint:build',
    'cssmin',
    'uglify_parallel',
    'string-replace:allhtml',
    'htmlmin',

    // Manifest and data
    'manifest_scripts',
    'modify_json:manifest_info',
    'manifest_no_gecko',
    'jsonlint:build',
    'json-minify',

    // Put the result together
    'copy:processed',
    'concat:global_css',
    'concat:global_js',
    'concat:battlePrediction',
    'concat:library',
    'concat:strategy',
    'clean:battlePrediction',
    'compress_images',
  ];

  /**
   * Steps of BUILD_TASKS that the development build ignores
   * @type {string[]}
   */
  const BUILD_TASKS_LOCAL_IGNORE = [
    // No seasonal ship icons
    'copy:seasonal',
    // Keep the console logs
    'removelogging',
    // Keep the development name of the devtools tab
    'string-replace:devtooltitle',
    // Keep the scripts readable
    'uglify_parallel',
    // Keep the name and icon of the source manifest
    'modify_json:manifest_info',
    // Keep the add-on id, for local Firefox
    'manifest_no_gecko',
    // Only the package size matters
    'compress_images',
  ];

  /**
   * Steps of BUILD_TASKS that the Firefox package ignores
   * @type {string[]}
   */
  const BUILD_TASKS_FIREFOX_IGNORE = [
    // Keep the scripts readable for the AMO review
    'uglify_parallel',
    // Keep the add-on id in the manifest
    'manifest_no_gecko',
  ];

  grunt.initConfig({
    // #region FILES

    /** Delete build folders */
    clean: {
      tmp: {
        src: [
          'build/tmp/**/*',
          'build/tmp/',
        ],
      },
      release: {
        src: [
          'build/release/**/*',
          'build/release/',
        ],
      },
      // The sources that concat:battlePrediction merged
      battlePrediction: {
        src: [
          'build/release/library/modules/BattlePrediction/',
        ],
      },
      testenv: {
        src: [
          'build/testenv/**/*',
          'build/testenv/',
        ],
      },
    },

    /** Copy files between the source and the build folders */
    copy: {
      tmpsrc: {
        expand: true,
        cwd: 'src/',
        src: [
          '**/*',
          // copy:statics and copy:seasonal take these from src/
          '!assets/img/**',
          '!assets/snd/**',
          '!assets/swf/**',
        ],
        dest: 'build/tmp/',
      },
      // Files that no build step changes
      statics: {
        expand: true,
        cwd: 'src/',
        src: [
          'assets/img/**',
          '!assets/img/payitems/**',
          '!assets/img/ships/*/**',
          '!assets/img/shipseasonal/**',
          'assets/snd/**',
          'assets/swf/**',
          'assets/js/*.js',
          '!assets/js/jquery.min.js',
          '!assets/js/bowser.min.js',
          '!assets/js/KanColleHelpers.js',
          // Vue DevTools, only for a page loaded from src/
          '!assets/js/vue-devtools.js',
          '!assets/js/vue.global.min.js',
        ],
        dest: 'build/release/',
      },
      // Only the seasonal ship icons in seasonal_icons.json
      seasonal: {
        expand: true,
        cwd: 'src/assets/img/shipseasonal/',
        src: '*.png',
        dest: 'build/release/assets/img/shipseasonal/',
        filter: (file) => {
          const match = file.match(/^.*[\/\\](\d+)(_.*)?.png$/);
          if (!match) {
            return false;
          }
          const ids = grunt.file.readJSON('src/data/seasonal_icons.json') || [];
          return ids.includes(Number(match[1]));
        },
      },
      // Files that the build steps changed
      processed: {
        expand: true,
        cwd: 'build/tmp/',
        src: [
          'assets/css/**/*',
          '!assets/css/bootstrap.css',
          'library/helpers/*.js',
          'library/injections/*.js',
          'library/injections/*.css',
          'library/modules/**/*.js',
          'library/workers/*.js',
          'pages/**/*',
          '!pages/devtools/themes/default/**',
          '!pages/strategy/tabs/**/*.js',
          '!pages/strategy/tabs/_tpl/**',
          'manifest.json',
          'data/*.json',
          'data/*.nedb',
          'data/lang/data/**/*.json',
        ],
        dest: 'build/release/',
      },
      testenv: {
        expand: true,
        src: [
          // some tests would load from the following 3 paths:
          'node_modules/babel-polyfill/dist/polyfill.min.js',
          'node_modules/qunit/**/*',
          'node_modules/jquery/**/*',

          'src/**/*',
          '!src/data/lang/node_modules/**/*',
          'tests/**/*',
        ],
        dest: 'build/testenv/',
      },
    },

    // #endregion

    // #region CHECKS

    /** Check the scripts; rules are in eslint.config.js */
    eslint: {
      src: {
        src: [
          'src/assets/js/global.js',
          'src/library/**/*.js',
          'src/pages/**/*.js',
        ],
      },
      test: {
        src: [
          'tests/library/**/*.js',
        ],
      },
      build: {
        src: [
          'build/tmp/assets/js/global.js',
          'build/tmp/library/**/*.js',
          'build/tmp/pages/**/*.js',
        ],
      },
    },

    /** Check the JSON files */
    jsonlint: {
      src: {
        options: {},
        src: [
          'src/manifest.json',
          'src/data/*.json',
          'src/data/lang/data/**/*.json',
        ],
      },
      build: {
        options: {
          format: true,
        },
        src: [
          'build/tmp/manifest.json',
          'build/tmp/data/*.json',
          'build/tmp/data/lang/data/**/*.json',
        ],
      },
    },

    // #endregion

    // #region UNIT TESTS

    /** Transpile the test environment; currently use just for running tests */
    babel: {
      options: {
        sourceMap: true,
        presets: [
          '@babel/preset-env',
        ],
      },
      testenv: {
        files: [
          {
            expand: true,
            cwd: 'build/testenv/',
            // for now only transpile code in "library" & "pages" (whitelist)
            // avoiding stepping into "assets" and "data".
            // same reason for "tests/library".
            src: [
              'src/library/**/*.js',
              'src/pages/**/*.js',
              'tests/library/**/*.js',
              'tests/pages/**/*.js',
            ],
            dest: 'build/testenv/',
          },
        ],
      },
    },

    /** Run the test pages in headless Chrome */
    qunit: {
      options: {
        puppeteer: {
          // some tests load JSON files of the source tree;
          // these args replace the task defaults, so keep its CI flag:
          // the Chrome sandbox does not work on the CI runners
          args: [
            '--allow-file-access-from-files',
            ...(process.env.CHROMIUM_FLAGS || (process.env.CI ? '--no-sandbox' : '')).split(' ').filter(Boolean),
          ],
        },
      },
      all: [
        'build/testenv/tests/**/*.html',
      ],
    },

    // #endregion

    // #region SCRIPTS, STYLES AND PAGES

    /** Remove console calls */
    removelogging: {
      console: {
        expand: true,
        cwd: 'build/tmp',
        src: [
          '**/*.js',
          '!data/lang/**',
          '!assets/js/*',
          '!library/helpers/KanColleHelpers.js',
          'assets/js/global.js',
        ],
        options: {
          // keep all 'warn' and 'error' by default
          methods: [
            'log',
            'info',
            'assert',
            'count',
            'clear',
            'group',
            'groupEnd',
            'groupCollapsed',
            'trace',
            'debug',
            'dir',
            'dirxml',
            'profile',
            'profileEnd',
            'time',
            'timeEnd',
            'timeStamp',
            'table',
            'exception',
          ],
        },
        dest: 'build/tmp/',
      },
    },

    /** Replace text in the pages, scripts and data */
    'string-replace': {
      // Build markers in the HTML comments
      allhtml: {
        src: 'build/tmp/pages/**/*.html',
        dest: 'build/tmp/',
        options: {
          replacements: [
            {
              pattern: /<!-- @buildimportjs (.*?) -->/ig,
              replacement: (match, path) => `<script type="text/javascript" src="${path}"></script>`,
            },
            {
              pattern: /<!-- @buildimportcss (.*?) -->/ig,
              replacement: (match, path) => `<link href="${path}" rel="stylesheet" type="text/css">`,
            },
            {
              pattern: /<!-- @nonbuildstart -->([\s\S]*?)<!-- @nonbuildend -->/ig,
              replacement: () => '',
            },
          ],
        },
      },
      // Name of the devtools tab
      devtooltitle: {
        src: 'build/tmp/pages/devtools/init.js',
        dest: 'build/tmp/',
        options: {
          replacements: [
            {
              pattern: /DevKC3Kai/ig,
              replacement: () => 'KanColle',
            },
          ],
        },
      },
      seasonalicons: {
        src: 'build/tmp/data/seasonal_icons.json',
        dest: 'build/tmp/',
        options: {
          replacements: [
            {
              pattern: /^.*$/g,
              replacement: '[]',
            },
          ],
        },
      },
    },

    /** Minify the styles, see the cssmin step in CUSTOM STEPS */
    cssmin: {
      all: {
        files: [
          {
            expand: true,
            cwd: 'build/tmp/',
            src: [
              'assets/css/global.css',
              'assets/css/keys.css',
              'library/**/*.css',
              'pages/**/*.css',
            ],
            dest: 'build/tmp/',
          },
        ],
      },
    },

    /** Minify the scripts; the uglify_parallel step runs this with the `uglify-part` option */
    uglify: {
      all: {
        options: {
          mangle: {
            reserved: [
              'window',
            ],
          },
        },
        files: [
          {
            expand: true,
            cwd: 'build/tmp/',
            src: [
              'assets/js/global.js',
              'library/**/*.js',
              'pages/**/*.js',
            ],
            dest: 'build/tmp/',
            // Without the option, all files. The path selects the part, because it never changes
            filter: (file) => {
              const part = grunt.option('uglify-part');
              return part === undefined || file.length % UGLIFY_PARTS === Number(part);
            },
          },
        ],
      },
    },

    /** Minify the pages */
    htmlmin: {
      all: {
        options: {
          removeComments: true,
          collapseWhitespace: true,
        },
        files: [
          {
            expand: true,
            cwd: 'build/tmp/',
            src: [
              'pages/**/*.html',
              // Vue templates: the minifier cannot parse `@` attributes, and Vue keeps whitespace
              '!pages/strategy2/**',
              '!pages/update/update.html',
              '!pages/popup/popup.html',
              '!pages/settings/settings.html',
              '!pages/settings/components/**',
              '!pages/devtools/panel/panel.html',
              '!pages/devtools/panel/components/**',
            ],
            dest: 'build/tmp/',
          },
        ],
      },
    },

    // #endregion

    // #region MANIFEST AND DATA

    /** Set the release name and icon in the manifest */
    modify_json: {
      manifest_info: {
        options: {
          fields: {
            name: 'KanColle Command Center 改',
            browser_action: {
              default_icon: 'assets/img/logo/19.png',
              default_popup: 'pages/popup/index.html',
            },
          },
        },
        files: {
          'build/tmp/manifest.json': [
            'build/tmp/manifest.json',
          ],
        },
      },
    },

    /** Minify the JSON files */
    'json-minify': {
      manifest: {
        files: 'build/tmp/manifest.json',
      },
      data1: {
        files: 'build/tmp/data/*.json',
      },
      data2: {
        files: 'build/tmp/data/lang/data/**/*.json',
      },
    },

    // #endregion

    // #region MERGE

    /** Merge many files into one */
    concat: {
      global_css: {
        src: [
          'build/tmp/assets/css/bootstrap.css',
          'build/tmp/assets/css/global.css',
        ],
        dest: 'build/release/assets/css/global.css',
      },
      // Same files as globalJsParts in the manifest_scripts task: keep them in step
      global_js: {
        src: [
          'build/tmp/assets/js/jquery.min.js',
          'build/tmp/assets/js/bowser.min.js',
          'build/tmp/library/helpers/BrowserHelper.js',
          'build/tmp/assets/js/global.js',
        ],
        dest: 'build/release/assets/js/global.js',
      },
      battlePrediction: {
        src: [
          'build/tmp/library/modules/BattlePrediction/BattlePrediction.js',
          'build/tmp/library/modules/BattlePrediction/**/*.js',
        ],
        dest: 'build/release/library/modules/BattlePrediction.js',
      },
      // Run by hand after a change in src/library/modules/BattlePrediction/
      battlePredictionDev: {
        src: [
          'src/library/modules/BattlePrediction/BattlePrediction.js',
          'src/library/modules/BattlePrediction/**/*.js',
        ],
        dest: 'src/library/modules/BattlePrediction.js',
      },
      library: {
        files: {
          'build/release/library/managers.js': [
            'build/tmp/library/managers/*.js',
          ],
          'build/release/library/objects.js': [
            'build/tmp/library/objects/*.js',
          ],
        },
      },
      strategy: {
        files: {
          'build/release/pages/strategy/allstrategytabs.js': [
            'build/tmp/pages/strategy/tabs/*/*.js',
          ],
        },
      },
    },

    // #endregion

    // #region PUBLISH

    /** Make the zip packages */
    compress: {
      release: {
        options: {
          archive: 'build/release.zip',
          pretty: true,
        },
        expand: true,
        cwd: 'build/release/',
        src: [
          '**/*',
        ],
        dest: './',
      },
      updater: {
        options: {
          archive: 'build/updater-win64.zip',
          pretty: true,
        },
        expand: true,
        cwd: 'misc/',
        src: [
          'update-kc3kai.py',
          'start-chrome-win.bat',
        ],
        dest: './',
      },
      firefox: {
        options: {
          archive: 'build/kc3kai-firefox.xpi',
          mode: 'zip',
        },
        expand: true,
        cwd: 'build/release/',
        src: [
          '**/*',
        ],
        dest: './',
      },
    },

    /** Upload to the Chrome Web Store */
    webstore_upload: {
      accounts: {
        dragonjet: {
          publish: true,
          client_id: process.env.WEBSTORE_CLIENT_ID,
          client_secret: process.env.WEBSTORE_CLIENT_SECRET,
          refresh_token: process.env.WEBSTORE_REFRESH_TOKEN,
        },
      },
      extensions: {
        kc3kai: {
          account: 'dragonjet',
          publish: true,
          appID: 'hkgmldnainaglpjngpajnnjfhpdjkohh',
          zip: 'build/release.zip',
        },
      },
    },

    // #endregion
  });

  // #region CUSTOM STEPS

  /**
   * Copy the files of the copy settings.
   * Much faster than grunt-contrib-copy, which reads each file again after the copy.
   */
  grunt.registerMultiTask('copy', function() {
    const files = this.files.filter((file) => !grunt.file.isDir(file.src[0]));
    new Set(files.map((file) => path.dirname(file.dest))).forEach((dir) => {
      fs.mkdirSync(dir, { recursive: true });
    });
    files.forEach((file) => {
      fs.copyFileSync(file.src[0], file.dest);
    });
    grunt.log.ok(`${files.length} files copied.`);
  });

  /** Minify the files of the cssmin settings, and make nested rules flat */
  grunt.registerMultiTask('cssmin', function() {
    // Here, because no other step needs this package
    const { transformSync } = require('esbuild');
    this.files.forEach((file) => {
      const { code, warnings } = transformSync(grunt.file.read(file.src[0]), {
        loader: 'css',
        minify: true,
        target: CSS_TARGET,
      });
      warnings.forEach((warning) => {
        grunt.log.writeln(`${file.src[0]}:${warning.location?.line}: ${warning.text}`);
      });
      grunt.file.write(file.dest, code);
    });
    grunt.log.ok(`${this.files.length} files minified.`);
  });

  /** Run uglify in some processes at the same time, each with its own part of the files */
  grunt.registerTask('uglify_parallel', function() {
    const done = this.async();
    const runPart = (part) => new Promise((resolve) => {
      grunt.util.spawn({
        grunt: true,
        args: [
          'uglify',
          `--uglify-part=${part}`,
        ],
      }, (error, result) => {
        grunt.log.writeln(result.stdout);
        resolve(!error);
      });
    });
    const parts = Array.from({ length: UGLIFY_PARTS }, (_, part) => runPart(part));
    Promise.all(parts).then((results) => done(results.every(Boolean)));
  });

  /**
   * Make the PNG files of the release smaller without a change of the pixels.
   * A file that does not become smaller, or that is not a real PNG, stays as it is.
   */
  grunt.registerTask('compress_images', function() {
    const done = this.async();
    // Here, because no other step needs this package
    const { losslessCompressPng } = require('@napi-rs/image');
    const files = grunt.file.expand('build/release/**/*.png');
    const sizes = { before: 0, after: 0 };
    const compressFile = async (file) => {
      const image = fs.readFileSync(file);
      const compressed = await losslessCompressPng(image).catch((error) => {
        grunt.log.writeln(`Not compressed: ${file} (${error.message})`);
        return image;
      });
      const isSmaller = compressed.length < image.length;
      sizes.before += image.length;
      sizes.after += isSmaller ? compressed.length : image.length;
      if (isSmaller) {
        fs.writeFileSync(file, compressed);
      }
    };
    const queue = files.values();
    const runPart = async () => {
      for (const file of queue) {
        await compressFile(file);
      }
    };
    Promise.all(Array.from({ length: COMPRESS_IMAGES_PARTS }, runPart)).then(() => {
      const [before, after] = [sizes.before, sizes.after].map((size) => (size / 1e6).toFixed(1));
      grunt.log.ok(`${files.length} images compressed: ${before} MB to ${after} MB.`);
      done();
    }).catch(done);
  });

  /**
   * Script paths of src/manifest.json for the release build, where some sources are merged
   * (see concat:global_js and concat:library). The source manifest stays the only list.
   */
  grunt.registerTask('manifest_scripts', () => {
    const file = 'build/tmp/manifest.json';
    const manifest = grunt.file.readJSON(file);
    // Sources merged into global.js, see concat:global_js
    const globalJsParts = [
      'assets/js/jquery.min.js',
      'assets/js/bowser.min.js',
      'library/helpers/BrowserHelper.js',
    ];
    const releasePath = (path) => {
      if (globalJsParts.includes(path)) {
        return 'assets/js/global.js';
      }
      const merged = path.match(/^library\/(objects|managers)\/[^/]+\.js$/);
      return merged ? `library/${merged[1]}.js` : path;
    };
    // Keep the first of the paths that become the same file
    const releasePaths = (paths) => [...new Set(paths.map(releasePath))];
    manifest.background.scripts = releasePaths(manifest.background.scripts);
    manifest.content_scripts.forEach((script) => {
      script.js = releasePaths(script.js);
    });
    grunt.file.write(file, JSON.stringify(manifest, null, '\t'));
  });

  /** Firefox add-on id is for dev/local Firefox only; keep it out of the Chrome release */
  grunt.registerTask('manifest_no_gecko', () => {
    const file = 'build/tmp/manifest.json';
    const manifest = grunt.file.readJSON(file);
    delete manifest.browser_specific_settings;
    grunt.file.write(file, JSON.stringify(manifest, null, '\t'));
  });

  /**
   * AMO does not allow remote code: put the same PIXI.js file in the Firefox package,
   * point map markers to it, and remove the remote script hosts from the CSP
   */
  grunt.registerTask('firefox_local_pixi', () => {
    const release = 'build/release/';
    grunt.file.copy('node_modules/pixi.js/dist/pixi.min.js', release + 'assets/js/pixi.min.js');
    const files = grunt.file.expand({ cwd: release }, 'pages/**/*.js')
      .filter((name) => grunt.file.read(release + name).includes(PIXI_CDN_URL));
    if (files.length === 0) {
      grunt.fail.warn('No page loads ' + PIXI_CDN_URL + '; update PIXI_CDN_URL and the pixi.js version');
    }
    files.forEach((name) => {
      const code = grunt.file.read(release + name);
      grunt.file.write(release + name, code.split(PIXI_CDN_URL).join('/assets/js/pixi.min.js'));
    });
    const manifestFile = release + 'manifest.json';
    const manifest = grunt.file.readJSON(manifestFile);
    manifest.content_security_policy = manifest.content_security_policy.replace(/ https:\/\/[^\s;]+/g, '');
    grunt.file.write(manifestFile, JSON.stringify(manifest));
    grunt.log.ok('PIXI.js bundled for ' + files.join(', ') + '; CSP: ' + manifest.content_security_policy);
  });

  // #endregion

  // #region COMMANDS

  /** Check the source */
  grunt.registerTask('test-src', [
    'eslint:src',
    'eslint:test',
    'jsonlint:src',
  ]);

  /** Run the unit tests */
  grunt.registerTask('test-unit', [
    'clean:testenv',
    'copy:testenv',
    'babel:testenv',
    'qunit',
  ]);

  /** Development build: the release build without the steps in BUILD_TASKS_LOCAL_IGNORE */
  grunt.registerTask('local', [
    ...BUILD_TASKS.filter((task) => !BUILD_TASKS_LOCAL_IGNORE.includes(task)),
    'clean:tmp',
  ]);

  /** Release build for Chrome */
  grunt.registerTask('build', BUILD_TASKS);

  /**
   * Firefox package: the release build without the steps in BUILD_TASKS_FIREFOX_IGNORE,
   * zipped as an .xpi
   */
  grunt.registerTask('firefox', () => {
    grunt.task.run([
      ...BUILD_TASKS.filter((task) => !BUILD_TASKS_FIREFOX_IGNORE.includes(task)),
      'firefox_local_pixi',
      'compress:firefox',
    ]);
  });

  /** Zip the release build and upload it to the Chrome Web Store */
  grunt.registerTask('webstore', [
    'compress:release',
    'webstore_upload:kc3kai',
  ]);

  // #endregion
};
