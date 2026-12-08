(function(){
	"use strict";
	/* global caches, Response */
	_gaq.push(['_trackPageview']);

	ConfigManager.load();
	KC3Meta.init("../../data/");
	KC3Translation.execute();

	const myVersion = chrome.runtime.getManifest().version;
	const RELEASE_API_URL = "https://api.github.com/repos/KC3Kai/KC3Kai/pulls?state=all&base=webstore";
	const RELEASE_CACHE_NAME = "updatePage";
	const RELEASE_CACHE_TIME_HEADER = "x-kc3-cached-at";
	const RELEASE_CACHE_TTL = 15 * 60 * 1000; // 15 minutes, max 4 API requests/hour per user
	const RELEASE_LIST_URL = "https://github.com/KC3Kai/KC3Kai/pulls?q=is%3Apr+base%3Awebstore";

	// Document ready
	$(document).on("ready", function(){
		$("#restartNow").on("click", function(){
			chrome.runtime.reload();
		});

		$("#restartLater").on("click", function(){
			$("#updateReady").hide();
		});

		$("#versionList").on("click", ".versionPR", function(){
			$("#versionText .title").html($(this).data("title"));
			$("#versionText .link a").text($(this).data("link"));
			$("#versionText .link a").attr("href", $(this).data("link"));
			$("#versionText .link").show();
			$("#versionText .desc").html(markdown.toHTML( $(this).data("desc") ));
		});

		// Check if there is an opener event flag
		if (window.location.hash.substring(1) == "installed") {
			$("#installed").show();
		} else if (window.location.hash.substring(1) == "updated") {
			$("#updated").show();
		}

		// Check if an available update is pending
		if (typeof localStorage.updateAvailable != "undefined" && localStorage.updateAvailable != myVersion) {
			$("#updateReady .updateReadyTitle span.num").text(localStorage.updateAvailable);
			$("#updateReady").show();
		}

		// Old cache lived in localStorage and took ~500K of its 5M quota
		localStorage.removeItem("updatePageReleases");

		// Get all release pull request,
		// cached because unauthenticated GitHub API allows only 60 requests/hour per IP
		readReleaseCache().then(cache => {
			if (cache && Date.now() - cache.time < RELEASE_CACHE_TTL) {
				$(".loading").hide();
				renderReleases(cache.data);
			} else {
				fetchReleases(cache);
			}
		});

	});

	/**
	 * Fetch the release list from GitHub, falling back to the stale cache on error.
	 * @param {?{time: number, data: Object[]}} cache - stale cache, or null
	 */
	function fetchReleases(cache) {
		$(".loading").show();
		$.ajax({
			url: RELEASE_API_URL,
			dataType: "JSON",
			timeout: 15000,
			complete: function(xhr, statusText){
				$(".loading").hide();
			},
			error: function(xhr, statusText, httpError){
				const errorText = (xhr.responseJSON || {}).message // message from github api
					// parsed http text -> network/http status -> unknown error
					|| httpError || [statusText, xhr.status].filter(v => !!v).join(" ") || "error";
				if (cache) {
					renderReleases(cache.data);
					$("<div></div>")
						.text(`Cached at ${new Date(cache.time).format("yyyy-mm-dd HH:MM")}: ${errorText}`)
						.prependTo("#versionList");
				} else {
					$("#versionList").text(errorText).append(" ",
						$("<a></a>", { href: RELEASE_LIST_URL, target: "_blank" }).text(RELEASE_LIST_URL)
					);
				}
			},
			success: function(response){
				writeReleaseCache(response);
				renderReleases(response);
			}
		});
	}

	/**
	 * Read the cached release list from the Cache API.
	 * @returns {Promise<?{time: number, data: Object[]}>} null when missing or broken
	 */
	function readReleaseCache() {
		return caches.open(RELEASE_CACHE_NAME)
			.then(cache => cache.match(RELEASE_API_URL))
			.then(cached => cached && cached.json().then(data => ({
				time: Number(cached.headers.get(RELEASE_CACHE_TIME_HEADER)),
				data,
			})))
			.then(cache => cache && Array.isArray(cache.data) && cache.time > 0 ? cache : null)
			.catch(() => null);
	}

	/**
	 * Save the release list to the Cache API, keyed by the API URL (keys must be http/https).
	 * @param {Object[]} data - GitHub pull request list
	 */
	function writeReleaseCache(data) {
		const cached = new Response(JSON.stringify(data), {
			headers: { [RELEASE_CACHE_TIME_HEADER]: String(Date.now()) },
		});
		caches.open(RELEASE_CACHE_NAME)
			.then(cache => cache.put(RELEASE_API_URL, cached))
			// ponytail: a failed write only loses the cache, page still renders
			.catch(() => {});
	}

	function renderReleases(response) {
		let foundInstalled = false;
		// Only show PR labelled with `type:release`
		// Only show recent 10 releases of page1 (30/p),
		// Order by `merged_at desc, created_at desc` as API not support
		const orderedReleases = response
			.filter(p => p.labels.some(l => l.name === "type:release"))
			.slice(0, 10).sort((a, b) => (
				// let null (not released) on top
				(b.merged_at === null) - (a.merged_at === null)
				|| new Date(b.merged_at).getTime() - new Date(a.merged_at).getTime()
				|| new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
			));
		$.each(orderedReleases, function(i, rel){
			// Create new entry on list
			const releaseBox = $("#factory .versionPR").clone();
			$(".versionName", releaseBox).text(rel.title);
			releaseBox.data("title", rel.title);
			releaseBox.data("link", rel.html_url);
			releaseBox.data("desc", rel.body);

			if (rel.title.indexOf(myVersion) > -1) {
				releaseBox.addClass("installed");
				foundInstalled = true;
			}

			if (foundInstalled) {
				$(".versionStatus", releaseBox).css({background:"#7c7"});
			} else {
				$(".versionStatus", releaseBox).css({background:"#f99"});
			}

			if (rel.merged_at) {
				$(".versionIcon img", releaseBox).attr("src",
					rel.number <= 3425 // no more webstore publish since this PR (2026-09-01)
					? "../../assets/img/social/ws.png"
					: "../../assets/img/social/gz.png"
				);
				$(".versionDate", releaseBox).text(
					new Date(rel.merged_at).format("UTC:yyyy-mm-dd HH:MM:ss Z")
				);
			} else {
				releaseBox.addClass("pending");
				$(".versionIcon img", releaseBox).attr("src", "../../assets/img/social/gh.png");
				$(".versionDate", releaseBox).text(KC3Meta.term("PageUpdateInDevelop"));
			}

			releaseBox.appendTo("#versionList");
		});

		$(".versionPR.installed").trigger("click");
	}

})();
