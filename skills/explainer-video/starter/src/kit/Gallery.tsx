import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {Backdrop} from '../engine/Backdrop';
import {LookProvider, ThemeProvider} from '../engine/look';
import {Burst, FieldLines, Glow, PointCloud, ScanLine} from '../fx/fx';
import {ArticleCard, Calendar, ChatCard, PaperCard, ProfileCard, RepoCard, ShareSheet, StatCard} from './cards';
import {Bars, Gauge, Meter, NumberGrid} from './charts';
import {Browser, Code, Cursor, Finger, Phone, Terminal, TapRipple, phoneSize} from './devices';
import {Keyboard, LockScreen, Messages, Notification, keyboardLayout} from './ios';
import {Codewords, QR} from './qr';
import {DotBeam, FaceCloud} from './face';
import {CrowdGrid, DotWall, EnclaveChip, FaceIDGlyph, Padlock, Polaroid, SettingsList, Spectrum, TouchIDButton, TrueDepthModule} from './faceid';
import {Arrow, Chip, Counter, Label, Note, Ring, Steps} from './ui';
import {PriceTag, SignOff} from './tag';

/** A visual check of every kit piece. Render stills of it: node tools/still.mjs --kit --at 0.5,1.5,… */
const ITEMS: {theme: 'dark' | 'light'; render: (f: number) => React.ReactNode}[] = [
	{
		theme: 'dark',
		render: (f) => {
			const ps = phoneSize(560);
			return (
				<div style={{position: 'absolute', left: 260, top: 330}}>
					<Phone w={560}>
						<Messages w={ps.sw} h={ps.sh} contact="Sam" bubbles={[{from: 'them', text: 'dinner tonight?', p: 1}, {from: 'me', text: 'yes! what time', p: 1}]} draft="what tim" frame={f} />
					</Phone>
				</div>
			);
		},
	},
	{
		theme: 'dark',
		render: () => {
			const L = keyboardLayout(940, true);
			const e = L.keys.e;
			return (
				<div style={{position: 'absolute', left: 70, top: 700}}>
					<Keyboard w={940} suggestions={['times', 'time', 'timing']} selected={1} zones={{w: 0.55, e: 1.6, r: 0.8}} zoneOpacity={1} zoneLabels={{w: '0%', e: '96%'}} pop={{key: 'e', p: 1}} />
					<Label x={e.x + e.w / 2} y={e.y - 140} text="hit zone" side="up" len={90} p={1} sub="Apple's name for it" />
				</div>
			);
		},
	},
	{
		theme: 'light',
		render: () => (
			<div style={{position: 'absolute', left: 70, top: 640}}>
				<Keyboard w={940} theme="light" suggestions={['"tim"', 'time', 'times']} highlight={{t: 1, i: 0.6, m: 0.3}} pressed={{t: 1}} />
			</div>
		),
	},
	{
		theme: 'dark',
		render: () => (
			<div style={{position: 'absolute', left: 90, top: 420}}>
				<Browser w={900} h={760} url="news.example.com">
					<div style={{padding: 30}}>
						<ArticleCard w={840} source="The Daily Byte" logo={<span>◆</span>} date="Oct 12, 2026" title="Why your phone keyboard is secretly resizing every key" dek="An invisible zone under each letter grows and shrinks while you type." mark={{text: 'secretly resizing', p: 1}} />
					</div>
				</Browser>
			</div>
		),
	},
	{
		theme: 'dark',
		render: (f) => (
			<div style={{position: 'absolute', left: 90, top: 400, display: 'flex', flexDirection: 'column', gap: 40}}>
				<Terminal w={900} h={360} title="acme-store — zsh" lines={[{text: 'git push origin main', prompt: true}, {text: 'Enumerating objects: 12, done.', color: '#8b949e'}, {text: 'npm run build', prompt: true}]} typed={0.7} frame={f} />
				<Code w={900} title="decode.ts" highlight={[3]} code={'import {decode} from "qr";\n\nconst text = decode(photo); // finds the 3 squares\nif (!text) retry();\nexport default text;'} />
			</div>
		),
	},
	{
		theme: 'dark',
		render: () => (
			<div style={{position: 'absolute', left: 110, top: 420, display: 'flex', flexDirection: 'column', gap: 40}}>
				<ChatCard w={860} question="How is an AI chip made?" answer="It starts as sand. The sand is purified into silicon, sliced into thin discs, and the circuit is printed onto them with light." p={0.8} />
				<RepoCard w={860} owner="acme" name="qr-rescue" desc="Reed–Solomon error correction, explained with pictures." stars={32861} topics={['qr-code', 'reed-solomon', 'error-correction']} />
			</div>
		),
	},
	{
		theme: 'dark',
		render: () => (
			<div style={{position: 'absolute', left: 100, top: 480}}>
				<PaperCard w={880} venue="Journal of the SIAM" date="1960" title="Polynomial Codes Over Certain Finite Fields" authors="I. S. Reed, G. Solomon" abstract="A code is described which can correct any combination of errors up to a fixed number, by adding redundant symbols to the message." mark={{text: 'correct any combination of errors', p: 1}} />
			</div>
		),
	},
	{
		theme: 'dark',
		render: () => (
			<div style={{position: 'absolute', left: 110, top: 360, display: 'flex', flexDirection: 'column', gap: 40}}>
				<ProfileCard w={860} handle="your.channel" name="your channel" bio="How everyday things actually work" posts="128" followers="41.2K" following="210" avatar="🧠" followed={1} />
				<ShareSheet w={860} contacts={[{name: 'Sam', color: '#f59e0b'}, {name: 'Lea', color: '#10b981'}, {name: 'Max', color: '#6366f1'}, {name: 'Ivy', color: '#ec4899'}]} pick={1} picked={1} sent={0} />
			</div>
		),
	},
	{
		theme: 'light',
		render: () => (
			<div style={{position: 'absolute', left: 80, top: 430, display: 'flex', flexWrap: 'wrap', gap: 36, width: 940}}>
				<Calendar w={560} month="July" year={2026} startDay={2} days={31} marks={{14: 'circle', 20: 'fill', 3: 'x', 4: 'x', 5: 'x'}} />
				<div style={{display: 'flex', flexDirection: 'column', gap: 30}}>
					<StatCard w={340} value="30%" label="can be lost" delta="level H" />
					<StatCard w={340} value="177²" label="biggest code" delta="version 40" deltaColor="#2563EB" />
				</div>
				<Gauge size={560} value={0.72} text="518,027" label="requests / second" />
			</div>
		),
	},
	{
		theme: 'dark',
		render: () => (
			<div style={{position: 'absolute', left: 90, top: 420, display: 'flex', flexDirection: 'column', gap: 50}}>
				<Bars w={900} h={420} unit="%" data={[{label: 'L', value: 7}, {label: 'M', value: 15}, {label: 'Q', value: 25}, {label: 'H', value: 30, color: '#F5B53D'}]} focus={3} />
				<NumberGrid cols={7} rows={6} lit={[3, 10, 17, 24]} />
				<Meter w={900} value={0.31} label="damage" text="31%" color="#F05252" />
			</div>
		),
	},
	{
		theme: 'dark',
		render: (f) => (
			<>
				<FieldLines x0={40} x1={1040} y={1220} count={10} height={110} pull={{x: 560, y: 1000, strength: 1}} flow={f / 60} />
				<Glow x={560} y={1040} r={200} />
				<Finger x={560} y={1000} from="top" size={190} press={0.5} />
				<Label x={860} y={1222} text="charge" side="up" len={180} p={1} />
				<Label x={240} y={1222} text="wires" side="up" len={120} p={1} />
				<Note x={60} y={1290}>Magnified illustration</Note>
				<TapRipple x={560} y={1000} p={0.4} />
			</>
		),
	},
	{
		theme: 'dark',
		render: (f) => (
			<PointCloud
				cx={540}
				cy={1020}
				scale={330}
				rot={f * 0.4 + 20}
				clusters={[
					{center: [-0.6, 0.3, 0], spread: 0.28, n: 60, color: '#F5B53D'},
					{center: [0.5, 0.4, 0.3], spread: 0.3, n: 60, color: '#60A5FA'},
					{center: [0.1, -0.5, -0.4], spread: 0.26, n: 60, color: '#F472B6'},
				]}
				focus={1}
			/>
		),
	},
	{
		theme: 'dark',
		render: () => (
			<div style={{position: 'absolute', left: 0, right: 0, top: 430, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 50}}>
				<QR text="https://example.com/menu" ecc="H" px={24} finders={1} timing={1} />
				<Codewords data={10} parity={8} lost={[2, 3, 4, 12]} lostP={1} rebuilt={0.6} />
			</div>
		),
	},
	{
		theme: 'light',
		render: () => (
			<div style={{position: 'absolute', left: 0, right: 0, top: 520, display: 'flex', justifyContent: 'center'}}>
				<QR text="https://example.com/menu" ecc="H" px={26} tear={{p: 1, fall: 0.35}} repair={0.7} />
				<ScanLine x={140} y={520} w={800} h={820} p={0.6} />
			</div>
		),
	},
	{
		theme: 'dark',
		render: () => {
			const ps = phoneSize(560);
			return (
				<div style={{position: 'absolute', left: 260, top: 330}}>
					<Phone w={560} time="12:52">
						<LockScreen w={ps.sw} h={ps.sh} time="12:52">
							<Notification w={ps.sw * 0.92} app="Menu" icon="🍝" iconBg="#16a34a" title="Table 12 — menu opened" body="Scanned from a torn QR code" time="now" />
							<Notification w={ps.sw * 0.92} app="Camera" icon="📷" iconBg="#525252" title="QR code found" body="example.com/menu" time="1m" />
						</LockScreen>
					</Phone>
				</div>
			);
		},
	},
	{
		theme: 'dark',
		render: () => (
			<div style={{position: 'absolute', left: 72, top: 420}}>
				<Steps labels={['FIND', 'ALIGN', 'READ', 'REPAIR']} active={2} p={0.5} right={<Counter value={30} suffix="%" size={56} />} />
				<div style={{display: 'flex', gap: 20, marginTop: 80}}>
					<Chip>level H</Chip>
					<Chip variant="solid" color="#F05252">torn</Chip>
					<Chip variant="outline" mono>a1b2c3d</Chip>
				</div>
				<div style={{marginTop: 70}}>
					<Counter value={208000000000} size={110} label="transistors" />
				</div>
				<svg style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}} width={1} height={1} />
				<Ring cx={480} cy={900} r={120} p={0.8} />
				<Arrow x1={160} y1={1060} x2={760} y2={980} p={1} />
				<Cursor x={700} y={1140} click={0.4} />
				<Burst x={300} y={1200} p={0.4} />
			</div>
		),
	},
	{
		theme: 'dark',
		render: (f) => (
			<div style={{position: 'absolute', left: 0, top: 380, width: 1080, display: 'flex', flexWrap: 'wrap', justifyContent: 'center'}}>
				<FaceCloud w={520} h={640} mode="dots" yaw={-25 + Math.sin(f / 30) * 5} />
				<FaceCloud w={520} h={640} mode="depth" yaw={30} />
				<FaceCloud w={520} h={640} mode="ir" yaw={8} eyes={1} />
				<FaceCloud w={520} h={640} mode="depth" yaw={20} flat={1} />
			</div>
		),
	},
	{
		theme: 'dark',
		render: (f) => (
			<>
				<div style={{position: 'absolute', left: 80, top: 420}}>
					<FaceCloud w={460} h={600} mode="ir" yaw={-10} eyes={0} beard={1} />
				</div>
				<div style={{position: 'absolute', left: 560, top: 420}}>
					<FaceCloud w={460} h={600} mode="dots" yaw={10} beard={1} landed={0.6} />
				</div>
				<DotBeam x0={540} y0={1700} box={{x: 600, y: 500, w: 380, h: 480}} p={0.5} />
				<div style={{position: 'absolute', left: 120, top: 1100, display: 'flex', gap: 60, alignItems: 'center'}}>
					<FaceIDGlyph size={170} scan={1} frame={f} />
					<FaceIDGlyph size={170} ok={1} />
					<Padlock size={80} open={0} />
					<Padlock size={80} open={1} />
				</div>
			</>
		),
	},
	{
		theme: 'dark',
		render: () => (
			<div style={{position: 'absolute', left: 70, top: 420, display: 'flex', flexDirection: 'column', gap: 40}}>
				<Spectrum w={940} p={1} ir={1} eye={1} />
				<TrueDepthModule w={940} flood={1} dot={1} ir={1} />
			</div>
		),
	},
	{
		theme: 'dark',
		render: () => (
			<div style={{position: 'absolute', left: 60, top: 400, display: 'flex', flexWrap: 'wrap', gap: 40, width: 960, alignItems: 'center'}}>
				<EnclaveChip size={420} enclave={1} lock={1} />
				<TouchIDButton size={240} scan={1} />
				<CrowdGrid n={400} cols={25} dot={14} gap={6} odd={212} oddP={1} />
			</div>
		),
	},
	{
		theme: 'light',
		render: () => (
			<div style={{position: 'absolute', left: 60, top: 420, display: 'flex', gap: 40, alignItems: 'flex-start'}}>
				<SettingsList w={560} path="Accessibility" title="Face ID & Attention" rows={[{label: 'Require Attention for Face ID', on: 1, note: 'TrueDepth camera will verify that you are looking at iPhone before unlocking.'}, {label: 'Attention Aware Features', on: 1}]} theme="light" />
				<Polaroid w={380} tilt={4} caption="me, 2024">
					<FaceCloud w={336} h={370} mode="ir" yaw={0} />
				</Polaroid>
			</div>
		),
	},
	{
		theme: 'dark',
		render: () => (
			<div style={{position: 'absolute', left: 90, top: 500}}>
				<DotWall w={900} h={700} p={1} />
			</div>
		),
	},
	{
		theme: 'dark',
		render: (f) => {
			const t0 = Math.floor(f / 60) * 60;
			return (
				<>
					<PriceTag from={t0} big="13 h" small="OF A FULL-TIME TEEN JOB" />
					<SignOff from={t0 + 10} glyph="1h">
						Your channel <span style={{opacity: 0.8, fontSize: 30}}>· new one every day</span>
					</SignOff>
				</>
			);
		},
	},

];

export const KIT_FRAMES = ITEMS.length * 60;

export const KitGallery: React.FC = () => {
	const frame = useCurrentFrame();
	const k = Math.min(ITEMS.length - 1, Math.floor(frame / 60));
	const it = ITEMS[k];
	return (
		<LookProvider>
			<ThemeProvider theme={it.theme}>
				<AbsoluteFill>
					<Backdrop lightness={it.theme === 'light' ? 1 : 0} />
					{it.render(frame)}
					<div style={{position: 'absolute', left: 40, top: 40, color: it.theme === 'light' ? '#333' : '#aaa', fontFamily: 'monospace', fontSize: 28}}>kit #{k}</div>
				</AbsoluteFill>
			</ThemeProvider>
		</LookProvider>
	);
};
