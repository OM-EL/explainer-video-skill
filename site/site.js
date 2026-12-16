// The page reads window.SITE (site/data.js, written by the starter's tools/site.mjs from the videos' own files).
(() => {
	const S = window.SITE;
	if (!S) return;
	const $ = (s, el = document) => el.querySelector(s);
	const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
	const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);
	const plain = (t) => String(t).replace(/\[([^\]]+)\]/g, '$1');
	const clock = (t) => {
		const m = Math.floor(t / 60);
		const s = t - m * 60;
		return `${m}:${s.toFixed(1).padStart(4, '0')}`;
	};
	const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
	const verdict = (v) => v.replace(/ — .*$/, '').replace(/ with (\d+) warning\(s\)/, (_, n) => `, ${n} warning${n === '1' ? '' : 's'}`);
	const WORDS = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
	const num = (n) => n.toLocaleString('en');
	const compact = (n) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 100000 ? 0 : 1).replace(/\.0$/, '')}K` : String(n));
	const day = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', {day: 'numeric', month: 'short', timeZone: 'UTC'});
	const daysBetween = (a, b) => Math.round((new Date(`${b}T12:00:00Z`) - new Date(`${a}T12:00:00Z`)) / 864e5);
	const ratio = (id) => {
		const [w, h] = id.split(':').map(Number);
		return w / h;
	};
	const PLAY = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5v11l9.5-5.5z" fill="currentColor"/></svg>';
	const PAUSE = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3h2v10H5zM9 3h2v10H9z" fill="currentColor"/></svg>';
	const dropNav = (id) => document.querySelector(`.top a[href="#${id}"]`)?.remove();
	const G = S.gallery || [];
	const hero = S.reels.find((r) => r.slug === S.hero) || S.reels[0];

	// One voice at a time: a video that starts making sound quiets the others.
	// Silent loops are muted again; videos you play one at a time (data-solo) are paused.
	const quiet = (v) => {
		if (!(v instanceof HTMLVideoElement) || v.muted || v.paused) return;
		document.querySelectorAll('video').forEach((o) => {
			if (o === v || o.muted || o.paused) return;
			if ('solo' in o.dataset) o.pause();
			else o.muted = true;
		});
	};
	document.addEventListener('play', (e) => quiet(e.target), true);
	document.addEventListener('volumechange', (e) => quiet(e.target), true);

	// A video plays while it is on screen and stops, sound and all, when it leaves.
	const whileVisible = (v, {threshold = 0.4, autoplay = true} = {}) => {
		if (!('IntersectionObserver' in window)) return;
		new IntersectionObserver(
			(es) =>
				es.forEach((x) => {
					if (x.isIntersecting) {
						v.dataset.visible = '1';
						if (autoplay && !reduce) v.play().catch(() => {});
					} else {
						delete v.dataset.visible;
						if (!v.paused) {
							v.muted = true;
							v.pause();
						}
					}
				}),
			{threshold},
		).observe(v);
	};

	// A sound button (and a click on the video): start again with sound, or mute.
	const soundButton = (btn, video, {on = 'Mute', off = 'Sound', restart = true} = {}) => {
		const label = $('span', btn);
		const sync = () => {
			const loud = !video.muted && !video.paused;
			btn.setAttribute('aria-pressed', String(loud));
			label.textContent = loud ? on : off;
		};
		const toggle = () => {
			if (video.muted || video.paused) {
				if (restart && video.muted) video.currentTime = 0;
				video.muted = false;
				video.play().catch(() => {});
			} else video.muted = true;
		};
		btn.addEventListener('click', toggle);
		video.addEventListener('click', toggle);
		['volumechange', 'play', 'pause'].forEach((ev) => video.addEventListener(ev, sync));
		sync();
	};

	// ------------------------------------------------------------ the film, in chapters
	{
		const F = S.film;
		const v = $('#film-video');
		if (!F) $('#film').remove();
		else {
			v.poster = F.poster;
			v.src = F.video;
			v.loop = true;
			if (!reduce) {
				v.autoplay = true;
				v.play().catch(() => {});
			}
			const B = F.beats || {};
			const CH = [
				['Research', ['opening', 'sources']],
				['Script and voice', ['script']],
				['Every word', ['words', 'code']],
				['Every frame', ['aspects']],
				['Review', ['review']],
				['Any subject', ['subjects', 'end']],
			];
			const ch = CH.filter(([, ids]) => ids.every((id) => B[id])).map(([name, ids]) => ({name, t0: B[ids[0]][0], t1: B[ids[ids.length - 1]][1]}));
			const list = $('#chapters');
			const clk = $('#film-clock');
			let btns = [];
			if (!ch.length) list.remove();
			else {
				list.style.setProperty('--n', ch.length);
				list.innerHTML = ch.map((c, i) => `<li><button class="chapter" type="button" data-i="${i}"><span>${c.name}</span><time>${mmss(c.t1 - c.t0)}</time></button></li>`).join('');
				btns = [...list.querySelectorAll('.chapter')];
				list.addEventListener('click', (e) => {
					const b = e.target.closest('.chapter');
					if (!b) return;
					v.currentTime = ch[+b.dataset.i].t0 + 0.02;
					v.play().catch(() => {});
				});
			}
			let lastSec = -1;
			let lastCh = -2;
			const tick = () => {
				const t = v.currentTime;
				const cur = ch.findIndex((c) => t >= c.t0 && t < c.t1);
				if (cur !== lastCh) {
					btns.forEach((b, i) => {
						if (i === cur) b.setAttribute('aria-current', 'true');
						else b.removeAttribute('aria-current');
						b.style.setProperty('--p', i < cur ? '1' : '0');
					});
					// on a narrow screen the row of chapters scrolls: keep the current one in view
					if (cur >= 0 && list.scrollWidth > list.clientWidth + 2) list.scrollTo({left: btns[cur].parentElement.offsetLeft - 16, behavior: reduce ? 'auto' : 'smooth'});
					lastCh = cur;
				}
				if (cur >= 0) btns[cur].style.setProperty('--p', ((t - ch[cur].t0) / (ch[cur].t1 - ch[cur].t0)).toFixed(4));
				const s = Math.floor(t);
				if (s !== lastSec) {
					clk.textContent = `${mmss(t)} / ${mmss(F.seconds)}`;
					lastSec = s;
				}
				requestAnimationFrame(tick);
			};
			requestAnimationFrame(tick);
			soundButton($('#film-sound'), v, {on: 'Mute', off: 'Watch with sound'});
		}
	}

	// ------------------------------------------------------------ results: views per Short, the selected one playing beside the chart
	{
		const seen = G.filter((g) => g.views).sort((a, b) => b.views - a.views);
		if (!seen.length) {
			$('#views').remove();
			dropNav('views');
		} else {
			const total = seen.reduce((n, g) => n + g.views, 0);
			const firstWeek = seen.every((g) => g.posted && g.views_on && daysBetween(g.posted, g.views_on) <= 7);
			$('#views-title').innerHTML = `${num(total)} views.<br>${firstWeek ? 'In their first week.' : `${WORDS[seen.length]} Shorts.`}`;
			const dates = [...new Set(seen.map((g) => g.views_on))].sort();
			$('#views-sub').textContent = `${WORDS[seen.length]} of the 3D Shorts below, on a new YouTube channel, counted ${firstWeek ? 'within a week of posting' : `on ${dates.map(day).join(' and ')}`}. Nothing was paid to promote them.`;
			$('#chart-title').textContent = `${WORDS[seen.length]} Shorts`;

			const step = 5000;
			const top = Math.max(step, Math.ceil(seen[0].views / step) * step);
			const ticks = top / step;
			const rows = $('#rows');
			rows.innerHTML = seen
				.map(
					(g, i) => `<li><button class="row" type="button" data-i="${i}" aria-pressed="${i === 0}" aria-label="${esc(g.subject)}: ${num(g.views)} views. Play it">
						<img src="${g.poster}" alt="" loading="lazy">
						<span class="row-name">${esc(g.subject)}</span>
						<span class="track" style="--tick: calc((100% - 120px) / ${ticks})"><span class="bar" style="--v:${(g.views / top).toFixed(4)}"></span><span class="val">${compact(g.views)}<small>views</small></span></span>
					</button></li>`,
				)
				.join('');
			$('#axis').innerHTML = `<span></span><span></span><span class="axis-ticks">${Array.from({length: ticks + 1}, (_, k) => `<span style="left: calc((100% - 120px) * ${k / ticks})">${k === 0 ? '0' : compact(k * step)}</span>`).join('')}</span>`;

			const pv = $('#phone-video');
			const cap = $('#phone-caption');
			const show = (i) => {
				const g = seen[i];
				rows.querySelectorAll('.row').forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
				pv.muted = true;
				pv.poster = g.poster;
				pv.src = g.video;
				pv.setAttribute('aria-label', `${g.subject}: ${plain(g.title)}`);
				if (!reduce && pv.dataset.visible) pv.play().catch(() => {});
				cap.innerHTML = `<span class="phone-subject">${esc(g.subject)}</span><span class="phone-views">${num(g.views)}<small>views</small></span><span class="phone-note">${g.watched ? `Watched ${Math.round(g.watched)}% through on average. ` : ''}Counted ${day(g.views_on)}.</span>`;
			};
			rows.addEventListener('click', (e) => {
				const b = e.target.closest('.row');
				if (b) show(+b.dataset.i);
			});

			// the tooltip: the numbers behind each bar
			const tip = document.createElement('div');
			tip.className = 'tip';
			tip.hidden = true;
			document.body.append(tip);
			rows.addEventListener('pointermove', (e) => {
				const b = e.target.closest('.row');
				if (!b) {
					tip.hidden = true;
					return;
				}
				const g = seen[+b.dataset.i];
				tip.innerHTML = `<b>${num(g.views)} views</b><br>${g.posted ? `Posted ${day(g.posted)}, counted ${day(g.views_on)}.` : `Counted ${day(g.views_on)}.`}${g.watched ? `<br>Watched ${Math.round(g.watched)}% through on average.` : ''}`;
				tip.hidden = false;
				tip.style.left = `${Math.min(innerWidth - 260, e.clientX + 16)}px`;
				tip.style.top = `${e.clientY + 18}px`;
			});
			rows.addEventListener('pointerleave', () => (tip.hidden = true));
			addEventListener('scroll', () => (tip.hidden = true), {passive: true});

			soundButton($('#phone-sound'), pv, {on: 'Mute', off: 'Sound'});
			whileVisible(pv);
			show(0);
		}
	}

	// ------------------------------------------------------------ the strip: every 3D Short, drifting by
	{
		if (!G.length) {
			$('#shorts').remove();
			dropNav('shorts');
		} else {
			$('#shorts-title').innerHTML = `${WORDS[G.length] || G.length} Shorts.<br>Built in 3D.`;
			const strip = $('#strip');
			const track = $('#strip-track');
			const tile = (g, copy) => `<li class="stile"${copy ? ' aria-hidden="true"' : ''}>
					<div class="stile-media">
						<video data-solo preload="none" playsinline poster="${g.poster}" src="${g.video}" aria-label="${esc(g.subject)}: ${esc(plain(g.title))}"></video>
						${g.views ? `<span class="stile-views">${compact(g.views)} views</span>` : ''}
						<button class="stile-play" type="button"${copy ? ' tabindex="-1"' : ''} aria-label="Play ${esc(g.subject)} with sound">${PLAY}</button>
					</div>
					<b>${esc(g.subject)}</b>
					<span>${esc(plain(g.title))}</span>
				</li>`;
			track.innerHTML = [...G.map((g) => tile(g, false)), ...G.map((g) => tile(g, true))].join('');
			track.style.setProperty('--drift', `${G.length * 7}s`);
			track.querySelectorAll('.stile').forEach((li) => {
				const v = $('video', li);
				const b = $('.stile-play', li);
				const sync = () => {
					const on = !v.paused;
					li.classList.toggle('loud', on);
					b.innerHTML = on ? PAUSE : PLAY;
					b.setAttribute('aria-label', `${on ? 'Pause' : 'Play'} ${v.getAttribute('aria-label').split(':')[0]}${on ? '' : ' with sound'}`);
				};
				const toggle = () => {
					if (v.paused) {
						v.muted = false;
						v.play().catch(() => {});
					} else v.pause();
				};
				b.addEventListener('click', toggle);
				v.addEventListener('click', toggle);
				v.addEventListener('play', sync);
				v.addEventListener('pause', sync);
				v.addEventListener('ended', () => {
					v.load(); // back to the poster
					sync();
				});
				whileVisible(v, {threshold: 0.1, autoplay: false});
			});
			const pause = $('#strip-pause');
			if (reduce) pause.remove();
			else
				pause.addEventListener('click', () => {
					const p = strip.classList.toggle('paused');
					pause.setAttribute('aria-pressed', String(p));
					pause.innerHTML = p ? `${PLAY}<span>Play</span>` : `${PAUSE}<span>Pause</span>`;
				});
		}
	}

	// ------------------------------------------------------------ one reel on its clock: any frame, every word
	{
		const video = $('#ex-video');
		const frame = $('#frame');
		const screen = $('#screen');
		const shapes = $('#shapes');
		const box = $('#script');
		const meta = $('#script-meta');
		const ASPECTS = ['9:16', '4:5', '1:1', '16:9'];
		let reel = hero;
		let shape = '9:16';

		const fit = () => {
			const a = ratio(shape);
			const maxW = screen.clientWidth || 480;
			const maxH = screen.clientHeight || 680;
			const w = Math.min(maxW, maxH * a);
			frame.style.width = `${Math.round(w)}px`;
			frame.style.height = `${Math.round(w / a)}px`;
		};
		addEventListener('resize', fit);
		const load = (keepTime) => {
			const f = reel.files[shape] || reel.files['9:16'];
			const t = video.currentTime;
			const playing = !video.paused;
			const muted = video.muted;
			video.poster = f.poster;
			video.src = f.video;
			video.muted = muted;
			video.setAttribute('aria-label', `${plain(reel.title)}, ${shape}`);
			if (keepTime)
				video.addEventListener(
					'loadedmetadata',
					() => {
						video.currentTime = Math.min(t, video.duration - 0.1);
						if (playing) video.play().catch(() => {});
					},
					{once: true},
				);
			else if (!reduce && video.dataset.visible) video.play().catch(() => {});
			fit();
		};

		// the frame shapes this reel was rendered in
		const drawShapes = () => {
			const have = ASPECTS.filter((id) => reel.files[id]);
			shapes.hidden = have.length < 2;
			shapes.innerHTML = have
				.map((id) => {
					const h = 18;
					return `<button class="shape" type="button" data-shape="${id}" aria-pressed="${id === shape}"><i style="width:${Math.round(h * ratio(id))}px;height:${h}px"></i>${id}</button>`;
				})
				.join('');
		};
		shapes.addEventListener('click', (e) => {
			const b = e.target.closest('.shape');
			if (!b || b.dataset.shape === shape) return;
			shape = b.dataset.shape;
			shapes.querySelectorAll('.shape').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
			load(true);
		});

		// the transcript, grouped into the caption's lines, on the video's clock
		let W = [];
		let lines = [];
		let lineOf = new Int32Array(0);
		let lis = [];
		let spans = [];
		let ol = null;
		let cur = -2;
		const build = () => {
			W = reel.transcript || [];
			lines = [];
			W.forEach((w, i) => {
				if (i === 0 || w[4] > 0) lines.push({t0: w[1], words: []});
				lines[lines.length - 1].words.push(i);
			});
			lineOf = new Int32Array(W.length);
			lines.forEach((l, li) => l.words.forEach((i) => (lineOf[i] = li)));
			box.innerHTML = `<ol>${lines
				.map((l, li) => `<li data-line="${li}"><time>${clock(l.t0)}</time><span>${l.words.map((i) => `<span class="w${W[i][3] ? ' key' : ''}" data-w="${i}">${esc(W[i][0])}</span>`).join(' ')}</span></li>`)
				.join('')}</ol>`;
			ol = $('ol', box);
			lis = [...ol.children];
			spans = [...box.querySelectorAll('.w')];
			cur = -2;
			meta.innerHTML = `Every word has a start and an end in <code>words.json</code>. Select a line to jump there.`;
			$('#counts').innerHTML = [
				[num(W.length), 'words'],
				[lines.length, 'caption lines'],
				[reel.scenes, 'scenes'],
				[mmss(reel.seconds), 'long'],
			]
				.map(([v, k]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`)
				.join('');
			$('#reel-sub').textContent = `${plain(reel.title)}: ${S.reels.length > 1 ? 'one of the examples' : 'the example'} in the starter, ${reel.facts} facts from ${reel.sources.length} sources, voiced, then drawn in ${num(reel.lines)} lines of code.${Object.keys(reel.files).length > 1 ? ' Change the frame while it plays: the voice keeps its place.' : ''}`;
			const rv = reel.review || {};
			$('#checks ul').innerHTML = (rv.lines || []).map(([level, check, msg]) => `<li class="${level === 'warn' ? 'warn' : ''}"><b>${esc(check)}</b> ${esc(msg)}</li>`).join('');
			$('#checks summary').textContent = rv.verdict ? `What the review checked: ${verdict(rv.verdict)}` : 'What the review checked';
		};
		const at = (t) => {
			let lo = 0;
			let hi = W.length - 1;
			let ans = -1;
			while (lo <= hi) {
				const mid = (lo + hi) >> 1;
				if (W[mid][1] <= t + 0.02) {
					ans = mid;
					lo = mid + 1;
				} else hi = mid - 1;
			}
			return ans;
		};
		const paint = (i) => {
			if (i === cur || !lis.length) return;
			const li = i < 0 ? -1 : lineOf[i];
			spans.forEach((s, k) => {
				s.classList.toggle('said', k < i);
				s.classList.toggle('now', k === i);
			});
			lis.forEach((l, k) => {
				l.classList.toggle('done', k < li);
				l.classList.toggle('live', k === li);
			});
			const row = lis[0].offsetHeight || 36;
			ol.style.transform = `translateY(${-Math.max(0, lis[Math.max(0, li)].offsetTop - row * 2)}px)`;
			cur = i;
		};
		const tick = () => {
			paint(at(video.currentTime));
			requestAnimationFrame(tick);
		};
		requestAnimationFrame(tick);
		box.addEventListener('click', (e) => {
			const w = e.target.closest('.w');
			const l = e.target.closest('li');
			const t = w ? W[+w.dataset.w][1] : l ? lines[+l.dataset.line].t0 : null;
			if (t == null) return;
			video.currentTime = Math.max(0, t - 0.05);
			video.play().catch(() => {});
		});

		const pick = (r) => {
			reel = r;
			if (!reel.files[shape]) shape = '9:16';
			drawShapes();
			build();
			load(false);
		};
		// more than one reel: a pick for each
		if (S.reels.length > 1) {
			const picks = document.createElement('div');
			picks.className = 'picks';
			picks.setAttribute('role', 'group');
			picks.setAttribute('aria-label', 'Reel');
			picks.innerHTML = S.reels.map((r) => `<button class="chip" type="button" data-slug="${r.slug}" aria-pressed="${r === hero}">${esc(r.subject || plain(r.title))}</button>`).join('');
			$('.desk').before(picks);
			picks.addEventListener('click', (e) => {
				const b = e.target.closest('.chip');
				if (!b) return;
				picks.querySelectorAll('.chip').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
				pick(S.reels.find((r) => r.slug === b.dataset.slug));
			});
		}
		soundButton($('#reel-sound'), video, {on: 'Mute', off: 'Play with sound'});
		whileVisible(video, {threshold: 0.3});
		pick(hero);
	}

	// ------------------------------------------------------------ building blocks: loops that play while on screen
	{
		const grid = $('#block-grid');
		if (!S.elements.length) {
			$('#blocks').remove();
			dropNav('blocks');
		} else {
			grid.innerHTML = S.elements
				.map(
					(e) =>
						`<figure class="block"><video muted loop playsinline preload="none" poster="${e.poster}" src="${e.video}" aria-label="${esc(e.name)}"></video><figcaption><b>${esc(e.name)}</b><span>${esc(e.what)}</span>${
							e.kind === '3d' ? `<small class="made">Lit 3D, from ${esc(e.from)}</small>` : e.code ? `<code>${esc(e.code)}</code>` : ''
						}</figcaption></figure>`,
				)
				.join('');
			grid.querySelectorAll('video').forEach((v) => whileVisible(v));
		}
	}

	// ------------------------------------------------------------ the steps, each with the file it leaves
	{
		const r = hero;
		const W = r.transcript || [];
		const dom = [...new Set(r.sources.map((s) => s.domain).filter(Boolean))];
		const wordsJson = W.slice(0, 3)
			.map((w) => `  {"text": "${esc(w[0])}", "t0": ${w[1].toFixed(3)}, "t1": ${w[2].toFixed(3)}}`)
			.join(',\n');
		const scenes = (r.sceneList || [])
			.slice(0, 4)
			.map((s) => `  {from: ${esc(s.from)}, component: <b>${esc(s.component)}</b>${s.transition ? `, transition: '${esc(s.transition)}'` : ''}},`)
			.join('\n');
		const rv = r.review || {lines: []};
		const pass = ['length', 'held', 'cadence', 'splices', 'loudness', 'captions'].map((k) => rv.lines.find((l) => l[1] === k && l[0] === 'pass')).filter(Boolean);
		const steps = [
			['Find the question people already have', 'Pick a subject and the angle a viewer has already wondered about. The skill checks what people search for and what has already been made.', `<span class="name">research.md</span>${esc(r.question || plain(r.title))}`],
			['Check every fact', 'Every claim in the script needs a source link and an exact quote. A line without one is rewritten or cut.', `<span class="name">facts.md</span><b>${r.facts} facts</b> from <b>${r.sources.length} sources</b>\n${dom.slice(0, 5).map((d) => `  ${esc(d)}`).join('\n')}`],
			['Write it to be said', 'Five hooks scored, one kept. Short spoken sentences, one comparison at a time. Square brackets mark the word that gets the box.', `<span class="name">script.md</span>${(r.script || []).slice(0, 2).map((l) => esc(l).replace(/\[([^\]]+)\]/g, '<b>[$1]</b>')).join('\n\n')}`],
			['Voice it, then time every word', 'An acted voice, or your own, measured for pace and loudness, then aligned so every word has a start and an end. The voice is the clock.', `<span class="name">words.json</span>[\n${wordsJson},\n  …${Math.max(0, W.length - 3)} more\n]`],
			['Draw each scene in code, keyed to a word', 'Scenes are React components. Each starts on a word and moves on the words that name things, so nothing is timed by hand.', `<span class="name">reel.tsx</span>scenes: [\n${scenes}\n  …\n]`],
			['Review it like a viewer', 'An automated check before anyone calls it done: held pictures, pace, the first frame, splices in the voice, loudness, caption lines. Then contact sheets to look at.', `<span class="name">review/report.md</span>${pass.map((l) => `✓ ${esc(l[1].padEnd(9))} ${esc(l[2].replace(/ \(.*$/, ''))}`).join('\n')}\n<b>${esc(verdict(rv.verdict || ''))}</b>`],
			['Render every frame shape', 'The same scenes, reframed: phone, feed, square and wide. A cover for each, and the post caption with its sources.', `<span class="name">terminal</span>npm run render -- ${r.slug}\nnpm run render -- ${r.slug} --aspect 4:5\nnpm run render -- ${r.slug} --aspect 1:1\nnpm run render -- ${r.slug} --aspect 16:9`],
		];
		$('#steps').innerHTML = steps.map(([h, p, file]) => `<li class="step"><div><h3>${h}</h3><p>${p}</p></div><pre class="file">${file}</pre></li>`).join('');
	}

	// ------------------------------------------------------------ display type: pull each full stop in to its word
	document.querySelectorAll('h1, .statement').forEach((h) => {
		h.innerHTML = h.innerHTML.replace(/([\w'’])\.(?=<br>|\s|$)/g, '$1<span class="stop">.</span>');
	});

	// ------------------------------------------------------------ copy buttons
	document.addEventListener('click', (e) => {
		const b = e.target.closest('.copy');
		if (!b) return;
		const text = document.getElementById(b.dataset.copy).textContent;
		navigator.clipboard?.writeText(text).then(() => {
			b.textContent = 'Copied';
			setTimeout(() => (b.textContent = 'Copy'), 1600);
		});
	});
})();
