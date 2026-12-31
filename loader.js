// 固定網址的入口：向主機拿頁面並在這裡顯示。主機的通道網址會變，寫在 server.json，由主機自動更新。
(async () => {
	const KEY = "scamguard_server";
	const wanted = new URLSearchParams(location.search).get("p") || "";
	const page = /^(stories|videos|points|privacy|terms)$/.test(wanted) ? `/${wanted}` : "";

	const get = async (server) => {
		const res = await fetch(`${server}/scamguard${page}`, { cache: "no-store", signal: AbortSignal.timeout(12000) });
		const html = res.ok ? await res.text() : "";
		if (!html.includes("data-consent=")) throw new Error("主機沒有回應");
		return { server, html };
	};
	const latest = async () => {
		const res = await fetch(`server.json?t=${Date.now()}`, { cache: "no-store" });
		const { url } = await res.json();
		if (!/^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/.test(url)) throw new Error("網址格式不對");
		return url;
	};
	const open = async () => {
		const last = sessionStorage.getItem(KEY);
		if (last) {
			try {
				return await get(last);
			} catch {
				sessionStorage.removeItem(KEY);
			}
		}
		return get(await latest());
	};

	const render = ({ server, html }) => {
		sessionStorage.setItem(KEY, server);
		window.scamGuardServer = server;
		const doc = new DOMParser().parseFromString(html, "text/html");
		for (const attr of ["href", "src"]) {
			doc.querySelectorAll(`[${attr}^="/"]`).forEach((n) => {
				const own = n.getAttribute(attr).match(/^\/scamguard(?:\/([a-z]+))?(#.*)?$/);
				n.setAttribute(attr, own ? `./${own[1] ? `?p=${own[1]}` : ""}${own[2] || ""}` : server + n.getAttribute(attr));
			});
		}
		// 樣式載好再顯示，避免閃一下沒排版的畫面
		const root = document.adoptNode(doc.documentElement);
		root.style.visibility = "hidden";
		const reveal = () => (root.style.visibility = "");
		const css = root.querySelector("link[rel=stylesheet]");
		css.onload = css.onerror = reveal;
		setTimeout(reveal, 4000);
		document.replaceChild(root, document.documentElement);
		// DOMParser 解析出來的 script 不會執行，要重新建立
		root.querySelectorAll("script").forEach((old) => {
			const s = document.createElement("script");
			s.async = false;
			if (old.src) s.src = old.src;
			else s.textContent = old.textContent;
			old.replaceWith(s);
		});
	};

	const $ = (id) => document.getElementById(id);
	const start = async () => {
		$("title").textContent = "正在開啟防詐 APP……";
		["why", "retry", "call"].forEach((id) => ($(id).hidden = true));
		let result;
		try {
			result = await open();
		} catch {
			$("title").textContent = "目前連不上服務";
			["why", "retry", "call"].forEach((id) => ($(id).hidden = false));
			return;
		}
		render(result);
	};
	$("retry").onclick = start;
	start();
})();
