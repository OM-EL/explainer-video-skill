// The page reads window.SITE (site/data.js, written by the starter's tools/site.mjs from the reels' own files).
(() => {
	const S = window.SITE;
	if (!S) return;
	const $ = (s, el = document) => el.querySelector(s);
	const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
	const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);
	const boxed = (t) => esc(t).replace(/\[([^\]]+)\]/g, '<span class="key">$1</span>');
	const plain = (t) => String(t).replace(/\[([^\]]+)\]/g, '$1');
	const clock = (t) => {
		const m = Math.floor(t / 60);
		const s = t - m * 60;
		return `${m}:${s.toFixed(1).padStart(4, '0')}`;
	};
	const verdict = (v) => v.replace(/ — .*$/, '').replace(/ with (\d+) warning\(s\)/, (_, n) => `, ${n} warning${n === '1' ? '' : 's'}`);
	const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.round(t % 60)).padStart(2, '0')}`;
	const ASPECTS = ['9:16', '4:5', '1:1', '16:9'];
	const ratio = (id) => {
		const [w, h] = id.split(':').map(Number);
		return w / h;
	};
	const hero = S.reels.find((r) => r.slug === S.hero) || S.reels[0];
	const WORDS = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
	const num = (n) => n.toLocaleString('en');
	const day = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', {day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'});

	// one voice at a time: a video that starts making sound quiets the others (players with controls pause)
	const quietOthers = (e) => {
		const v = e.target;
		if (!(v instanceof HTMLVideoElement) || v.muted || v.paused) return;
		document.querySelectorAll('video').forEach((o) => {
			if (o === v || o.muted || o.paused) return;
			if (o.controls) o.pause();
			else o.muted = true;
		});
	};
	document.addEventListener('play', quietOthers, true);
	document.addEventListener('volumechange', quietOthers, true);

	// ------------------------------------------------------------ hero: the reel and its script, on one clock
	{
		const video = $('#hero-video');
		const f = hero.files['9:16'];
		video.poster = f.poster;
		video.src = f.video;
		video.setAttribute('aria-label', plain(hero.title));
		if (!reduce) {
			video.autoplay = true;
			video.play().catch(() => {});
		}
		$('#hero-caption').innerHTML = `<span>${boxed(hero.title)}</span><span>${mmss(hero.seconds)}</span>`;

		const W = hero.transcript; // [text, t0, t1, key, 0 | 1 new caption line | 2 new sentence]
		const lines = [];
		W.forEach((w, i) => {
			if (i === 0 || w[4] > 0) lines.push({t0: w[1], words: []});
			lines[lines.length - 1].words.push(i);
		});
		const lineOf = new Int32Array(W.length);
		lines.forEach((l, li) => l.words.forEach((i) => (lineOf[i] = li)));
		const box = $('#hero-script');
		box.innerHTML = `<ol>${lines
			.map((l, li) => `<li data-line="${li}"><time>${clock(l.t0)}</time><span>${l.words.map((i) => `<span class="w${W[i][3] ? ' key' : ''}" data-w="${i}">${esc(W[i][0])}</span>`).join(' ')}</span></li>`)
			.join('')}</ol>`;
		const ol = $('ol', box);
		const lis = [...ol.children];
		const spans = [...box.querySelectorAll('.w')];
		const meta = $('#hero-meta');
		let cur = -2;

		const at = (t) => {
			// the last word that has started (binary search on t0)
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
			if (i === cur) return;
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
			const target = lis[Math.max(0, li)];
			ol.style.transform = `translateY(${-Math.max(0, target.offsetTop - row * 2)}px)`;
			if (i >= 0) meta.innerHTML = `Word ${i + 1} of ${W.length}, said at ${W[i][1].toFixed(2)} s. Times from <code>words.json</code>.`;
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

		const btn = $('#hero-sound');
		const label = $('span', btn);
		const sync = () => (label.textContent = video.muted || video.paused ? 'Play with sound' : 'Mute');
		btn.addEventListener('click', () => {
			if (video.muted || video.paused) {
				if (video.muted) video.currentTime = 0;
				video.muted = false;
				video.loop = false;
				video.play().catch(() => {});
			} else {
				video.muted = true;
			}
			sync();
		});
		video.addEventListener('click', () => btn.click());
		video.addEventListener('volumechange', sync);
		video.addEventListener('pause', sync);
		video.addEventListener('play', sync);
		video.addEventListener('ended', () => {
			video.muted = true;
			video.loop = true;
			video.play().catch(() => {});
			sync();
		});
	}

	// ------------------------------------------------------------ gallery: finished Shorts made the same way, in 3D
	{
		const G = S.gallery || [];
		if (!G.length) {
			$('#gallery').remove();
			document.querySelector('.top a[href="#gallery"]')?.remove();
		} else {
			const wall = $('#wall');
			$('#gallery-title').textContent = `${WORDS[G.length] || G.length} Shorts, built in 3D`;
			const sound = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 6h2.5L8 3v10L4.5 10H2z" fill="currentColor"/><path d="M10.5 5.5a3.5 3.5 0 0 1 0 5M12.3 3.6a6 6 0 0 1 0 8.8" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>';
			wall.innerHTML = G.map(
				(g, i) => `<li class="tile">
					<div class="tile-media">
						<video muted loop playsinline preload="none" poster="${g.poster}" src="${g.video}" aria-label="${esc(g.subject)}: ${esc(plain(g.title))}"></video>
						<button class="tile-sound" type="button" aria-pressed="false" data-i="${i}" aria-label="Play ${esc(g.subject)} with sound">${sound}<span>Sound</span></button>
						<span class="tile-len">${mmss(g.seconds)}</span>
					</div>
					<h3>${esc(g.subject)}</h3>
					<p class="tile-hook">${boxed(g.title)}</p>
					<p class="tile-scenes">${esc(g.scenes)}</p>
					${g.views ? `<p class="tile-views"><b>${num(g.views)}</b> views${g.watched ? `, <b>${Math.round(g.watched)}%</b> watched on average` : ''}</p>` : ''}
				</li>`,
			).join('');

			// the intro's last sentence and the note under the wall, from the counts themselves
			const seen = G.filter((g) => g.views).sort((a, b) => b.views - a.views);
			const top = seen.filter((g) => g.views >= 5000);
			if (top.length >= 2)
				$('#gallery-top').textContent = ` The ${WORDS[top.length].toLowerCase()} most watched have between ${num(top[top.length - 1].views)} and ${num(top[0].views)} views each.`;
			if (seen.length) {
				const dates = [...new Set(seen.map((g) => g.views_on))];
				const main = dates.sort((a, b) => seen.filter((g) => g.views_on === b).length - seen.filter((g) => g.views_on === a).length)[0];
				const rest = seen.filter((g) => g.views_on !== main);
				$('#wall-note').textContent = `Views are public YouTube Shorts counts on ${day(main)}${rest.length ? ` (${rest.map((g) => g.subject).join(' and ')}: ${day(rest[0].views_on)})` : ''}.`;
			} else $('#wall-note').remove();

			const vids = [...wall.querySelectorAll('video')];
			const btns = [...wall.querySelectorAll('.tile-sound')];
			// the tile's look follows the video, so a video quieted by another one updates too
			vids.forEach((v, i) => {
				const b = btns[i];
				const sync = () => {
					const on = !v.muted && !v.paused;
					v.closest('.tile').classList.toggle('loud', on);
					b.setAttribute('aria-pressed', String(on));
					b.setAttribute('aria-label', `${on ? 'Mute' : 'Play'} ${G[i].subject}${on ? '' : ' with sound'}`);
					$('span', b).textContent = on ? 'Mute' : 'Sound';
					if (!on) v.loop = true;
				};
				v.addEventListener('volumechange', sync);
				v.addEventListener('pause', sync);
				v.addEventListener('play', sync);
				v.addEventListener('ended', () => {
					v.muted = true;
					v.loop = true;
					v.play().catch(() => {});
				});
			});
			const toggle = (i) => {
				const v = vids[i];
				if (v.muted || v.paused) {
					v.currentTime = 0;
					v.loop = false;
					v.muted = false;
					v.play().catch(() => {});
				} else v.muted = true;
			};
			wall.addEventListener('click', (e) => {
				const b = e.target.closest('.tile-sound');
				const v = e.target.closest('video');
				if (b) toggle(+b.dataset.i);
				else if (v) toggle(vids.indexOf(v));
			});
			// silent loops play while they are on screen; one leaving the screen stops, sound and all
			if ('IntersectionObserver' in window) {
				const io = new IntersectionObserver(
					(es) =>
						es.forEach((x) => {
							const v = x.target;
							if (x.isIntersecting) {
								if (!reduce) v.play().catch(() => {});
							} else {
								v.muted = true;
								v.pause();
							}
						}),
					{threshold: 0.5},
				);
				vids.forEach((v) => io.observe(v));
			}
		}
	}

	// ------------------------------------------------------------ examples: pick a reel, pick a frame
	{
		const video = $('#ex-video');
		const frame = $('#frame');
		const screen = $('#screen');
		const picks = $('#picks');
		const shapes = $('#shapes');
		const stats = $('#stats');
		const checks = $('#checks ul');
		let reel = S.reels[0];
		let shape = '9:16';

		const n = S.reels.length;
		const nw = WORDS[n] || String(n);
		$('#examples-title').textContent = n === 1 ? 'One video, start to finish' : `${nw} videos, ${nw.toLowerCase()} subjects`;

		picks.innerHTML = S.reels
			.map(
				(r, i) =>
					`<li><button class="pick" role="tab" type="button" data-i="${i}" aria-selected="${i === 0}"><b>${esc(r.subject || plain(r.title))}</b><span class="sub">${boxed(r.title)}</span></button></li>`,
			)
			.join('');
		shapes.innerHTML = ASPECTS.map((id) => {
			const r = ratio(id);
			const h = 22;
			return `<button class="shape" type="button" data-shape="${id}" aria-pressed="${id === shape}"><i style="width:${Math.round(h * r)}px;height:${h}px"></i>${id}</button>`;
		}).join('');

		const fit = () => {
			const a = ratio(shape);
			const maxW = screen.clientWidth || 600;
			const maxH = Math.min(innerHeight * 0.78, 760);
			const w = Math.min(maxW, maxH * a);
			frame.style.width = `${Math.round(w)}px`;
			frame.style.height = `${Math.round(w / a)}px`;
		};
		addEventListener('resize', fit);

		const load = (keepTime) => {
			const f = reel.files[shape] || reel.files['9:16'];
			const t = keepTime ? video.currentTime : 0;
			const playing = keepTime && !video.paused;
			video.poster = f.poster;
			video.src = f.video;
			video.setAttribute('aria-label', `${plain(reel.title)}, ${shape}`);
			if (keepTime) {
				video.addEventListener(
					'loadedmetadata',
					() => {
						video.currentTime = Math.min(t, video.duration - 0.1);
						if (playing) video.play().catch(() => {});
					},
					{once: true},
				);
			}
			fit();
		};

		const show = (i) => {
			reel = S.reels[i];
			[...picks.querySelectorAll('.pick')].forEach((b, k) => b.setAttribute('aria-selected', String(k === i)));
			if (!reel.files[shape]) shape = '9:16';
			[...shapes.children].forEach((b) => {
				b.disabled = !reel.files[b.dataset.shape];
				b.setAttribute('aria-pressed', String(b.dataset.shape === shape));
			});
			const n = Object.keys(reel.files).length;
			$('#shapes-note').textContent =
				n === 4 ? 'Switch while it plays: the voice keeps its place, the scenes reframe.' : `This one is rendered at ${Object.keys(reel.files).join(' and ')} only.`;
			const rv = reel.review || {};
			const rows = [
				['Length', mmss(reel.seconds)],
				['Words', reel.words],
				['Pictures', rv.events ? `${rv.events}, one every ${rv.every} s` : null],
				['Facts', `${reel.facts}, from ${reel.sources.length} sources`],
				['Scenes', reel.scenes],
				['Code', `${reel.lines.toLocaleString('en')} lines`],
				['Loudness', rv.lufs != null ? `${rv.lufs} LUFS` : null],
				['Review', rv.verdict ? verdict(rv.verdict) : null],
			].filter((r) => r[1] != null);
			stats.innerHTML = rows.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('');
			checks.innerHTML = (rv.lines || []).map(([level, check, msg]) => `<li class="${level === 'warn' ? 'warn' : ''}"><span><b>${esc(check)}</b> ${esc(msg)}</span></li>`).join('');
			load(false);
		};

		picks.addEventListener('click', (e) => {
			const b = e.target.closest('.pick');
			if (b) show(+b.dataset.i);
		});
		picks.addEventListener('keydown', (e) => {
			if (!['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
			const all = [...picks.querySelectorAll('.pick')];
			const i = all.indexOf(document.activeElement);
			if (i < 0) return;
			const j = (i + (e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : all.length - 1)) % all.length;
			all[j].focus();
			show(j);
			e.preventDefault();
		});
		shapes.addEventListener('click', (e) => {
			const b = e.target.closest('.shape');
			if (!b || b.disabled || b.dataset.shape === shape) return;
			shape = b.dataset.shape;
			[...shapes.children].forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
			load(true);
		});
		show(0);
	}

	// ------------------------------------------------------------ the film
	if (S.film) {
		const v = $('#film-video');
		v.poster = S.film.poster;
		v.src = S.film.video;
		$('#film-title').textContent = `How one is made, in ${Math.round(S.film.seconds)} seconds`;
	} else {
		$('#film').remove();
		document.querySelector('.top a[href="#film"]')?.remove();
	}

	// ------------------------------------------------------------ the steps, each with the file it leaves
	{
		const r = hero;
		const W = r.transcript;
		const dom = [...new Set(r.sources.map((s) => s.domain).filter(Boolean))];
		const firstKey = W.findIndex((w) => w[3]);
		const wordsJson = W.slice(0, 3)
			.map((w) => `  {"text": "${esc(w[0])}", "t0": ${w[1].toFixed(3)}, "t1": ${w[2].toFixed(3)}}`)
			.join(',\n');
		const scenes = (r.sceneList || [])
			.slice(0, 4)
			.map((s) => `  {from: ${esc(s.from)}, component: <b>${esc(s.component)}</b>${s.transition ? `, transition: '${s.transition}'` : ''}},`)
			.join('\n');
		const rv = r.review || {lines: []};
		const pick = ['length', 'held', 'cadence', 'splices', 'loudness', 'captions'];
		const pass = pick.map((k) => rv.lines.find((l) => l[1] === k && l[0] === 'pass')).filter(Boolean);
		const steps = [
			[
				'Find the question people already have',
				'Pick a subject and the angle a viewer has already wondered about. The skill checks what people search for and what has already been made.',
				`<span class="name">research.md</span>${esc(r.question || plain(r.title))}`,
			],
			[
				'Check every fact',
				'Every claim in the script needs a source link and an exact quote. A line without one is rewritten or cut.',
				`<span class="name">facts.md</span><b>${r.facts} facts</b> from <b>${r.sources.length} sources</b>\n${dom
					.slice(0, 5)
					.map((d) => `  ${esc(d)}`)
					.join('\n')}`,
			],
			[
				'Write it to be said',
				'Five hooks scored, one kept. Short spoken sentences, one comparison at a time. Square brackets mark the word that gets the box.',
				`<span class="name">script.md</span>${(r.script || []).slice(0, 2).map((l) => esc(l).replace(/\[([^\]]+)\]/g, '<b>[$1]</b>')).join('\n\n')}`,
			],
			[
				'Voice it, then time every word',
				'An acted voice (or your own), measured for pace and loudness, then aligned so every word has a start and an end. The voice is the clock.',
				`<span class="name">words.json</span>[\n${wordsJson},\n  …${W.length - 3} more\n]`,
			],
			[
				'Draw each scene in code, keyed to a word',
				'Scenes are React components. Each starts on a word and moves on the words that name things, so nothing is timed by hand.',
				`<span class="name">reel.tsx</span>scenes: [\n${scenes}\n  …\n]`,
			],
			[
				'Review it like a viewer',
				'An automated check before anyone calls it done: held pictures, pace, the first frame, splices in the voice, loudness, caption lines. Then contact sheets to look at.',
				`<span class="name">review/report.md</span>${pass.map((l) => `✓ ${esc(l[1].padEnd(9))} ${esc(l[2].replace(/ \(.*$/, ''))}`).join('\n')}\n<b>${esc(verdict(rv.verdict || ''))}</b>`,
			],
			[
				'Render every frame shape',
				'The same scenes, reframed: phone, feed, square and wide. A cover for each, and the post caption with its sources.',
				`<span class="name">terminal</span>npm run render -- ${r.slug}\nnpm run render -- ${r.slug} --aspect 4:5\nnpm run render -- ${r.slug} --aspect 1:1\nnpm run render -- ${r.slug} --aspect 16:9`,
			],
		];
		if (firstKey < 0) steps[2][1] = steps[2][1].replace(' Square brackets mark the word that gets the box.', '');
		$('#steps').innerHTML = steps.map(([h, p, file]) => `<li class="step"><div><h3>${h}</h3><p>${p}</p></div><pre class="file">${file}</pre></li>`).join('');
	}

	// ------------------------------------------------------------ building blocks: loops that play while on screen
	{
		const grid = $('#block-grid');
		grid.innerHTML = S.elements
			.map(
				(e) =>
					`<figure class="block"><video muted loop playsinline preload="none" poster="${e.poster}" src="${e.video}" aria-label="${esc(e.name)}"></video><figcaption><b>${esc(e.name)}</b><span>${esc(e.what)}</span>${
						e.kind === '3d' ? `<small class="made">Lit 3D, from ${esc(e.from)}</small>` : e.code ? `<code>${esc(e.code)}</code>` : ''
					}</figcaption></figure>`,
			)
			.join('');
		if (!reduce && 'IntersectionObserver' in window) {
			const io = new IntersectionObserver(
				(es) =>
					es.forEach((x) => {
						if (x.isIntersecting) x.target.play().catch(() => {});
						else x.target.pause();
					}),
				{threshold: 0.4},
			);
			grid.querySelectorAll('video').forEach((v) => io.observe(v));
		}
		if (!S.elements.length) $('#blocks').remove();
	}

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
