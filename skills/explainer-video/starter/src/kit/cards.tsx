import React from 'react';
import {getInputProps} from 'remotion';
import {ACCOUNT} from '../account';
import {E, clamp01, fmt, mix, prog} from '../engine/motion';
import {Card, Mark, useKit} from './ui';

/* Sources shown as they are named: the article, the paper, the repo, the chat. */

export const ChatCard: React.FC<{w?: number; question: string; answer: string; p?: number; name?: string; accent?: string}> = ({
	w = 860,
	question,
	answer,
	p = 1,
	name = 'Assistant',
	accent = '#D97757',
}) => {
	const {pal, fonts} = useKit();
	const shown = answer.slice(0, Math.round(answer.length * clamp01(p)));
	return (
		<Card w={w} pad={34} radius={34}>
			<div style={{display: 'flex', alignItems: 'center', gap: 14, fontFamily: fonts.ui, fontWeight: 600, fontSize: 26, color: pal.muted, marginBottom: 26}}>
				<svg width={30} height={30} viewBox="0 0 30 30">
					{[0, 45, 90, 135].map((a) => (
						<rect key={a} x={13} y={2} width={4} height={26} rx={2} fill={accent} transform={`rotate(${a} 15 15)`} />
					))}
				</svg>
				{name}
			</div>
			<div style={{display: 'flex', justifyContent: 'flex-end', marginBottom: 24}}>
				<div style={{background: pal.mode === 'dark' ? '#2a2d36' : '#eef0f4', borderRadius: 28, padding: '18px 26px', fontFamily: fonts.ui, fontSize: 32, color: pal.ink, maxWidth: '80%'}}>{question}</div>
			</div>
			<div style={{fontFamily: fonts.ui, fontSize: 31, lineHeight: 1.45, color: pal.ink, minHeight: 90}}>
				{shown}
				{p < 1 && <span style={{display: 'inline-block', width: 14, height: 14, borderRadius: 7, background: pal.ink, marginLeft: 6}} />}
			</div>
		</Card>
	);
};

export const ArticleCard: React.FC<{
	w?: number;
	source: string;
	logo?: React.ReactNode;
	date?: string;
	title: string;
	dek?: string;
	mark?: {text: string; p: number};
	style?: React.CSSProperties;
}> = ({w = 880, source, logo, date, title, dek, mark, style}) => {
	const {pal, fonts} = useKit();
	const renderTitle = () => {
		if (!mark || !title.includes(mark.text)) return title;
		const [a, b] = title.split(mark.text);
		return (
			<>
				{a}
				<Mark p={mark.p}>{mark.text}</Mark>
				{b}
			</>
		);
	};
	return (
		<Card w={w} pad={40} radius={30} style={{background: pal.mode === 'dark' ? '#f7f7f8' : '#ffffff', color: '#0c0d10', ...style}}>
			<div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontFamily: fonts.ui, fontSize: 24, color: '#5f6470', marginBottom: 22}}>
				<div style={{display: 'flex', alignItems: 'center', gap: 12, fontWeight: 800, color: '#0c0d10', fontSize: 27, letterSpacing: '-0.01em'}}>
					{logo}
					{source}
				</div>
				{date && <div>{date}</div>}
			</div>
			<div style={{fontFamily: fonts.caption, fontWeight: 800, fontSize: 48, lineHeight: 1.12, letterSpacing: '-0.02em'}}>{renderTitle()}</div>
			{dek && <div style={{fontFamily: fonts.ui, fontSize: 28, lineHeight: 1.4, color: '#4b505b', marginTop: 18}}>{dek}</div>}
		</Card>
	);
};

export const PaperCard: React.FC<{w?: number; venue?: string; title: string; authors: string; abstract?: string; mark?: {text: string; p: number}; date?: string}> = ({
	w = 880,
	venue = 'Paper',
	title,
	authors,
	abstract,
	mark,
	date,
}) => {
	const {fonts} = useKit();
	const body = abstract ?? '';
	let content: React.ReactNode = body;
	if (mark && body.includes(mark.text)) {
		const [a, b] = body.split(mark.text);
		content = (
			<>
				{a}
				<Mark p={mark.p}>{mark.text}</Mark>
				{b}
			</>
		);
	}
	return (
		<Card w={w} pad={42} radius={18} style={{background: '#fffdf8', color: '#1b1b1b'}}>
			<div style={{fontFamily: fonts.ui, fontSize: 22, color: '#b31b1b', fontWeight: 700, letterSpacing: '0.02em', marginBottom: 14}}>
				{venue}
				{date && <span style={{color: '#777', fontWeight: 500, marginLeft: 14}}>{date}</span>}
			</div>
			<div style={{fontFamily: fonts.serif, fontSize: 50, lineHeight: 1.12, marginBottom: 14}}>{title}</div>
			<div style={{fontFamily: fonts.ui, fontSize: 24, color: '#2f5fb3', marginBottom: 18}}>{authors}</div>
			<div style={{fontFamily: fonts.serif, fontSize: 29, lineHeight: 1.45, color: '#333'}}>{content}</div>
		</Card>
	);
};

export const RepoCard: React.FC<{w?: number; owner: string; name: string; desc: string; stars: number; lang?: string; langColor?: string; topics?: string[]}> = ({
	w = 860,
	owner,
	name,
	desc,
	stars,
	lang = 'TypeScript',
	langColor = '#3178c6',
	topics = [],
}) => {
	const {pal, fonts} = useKit();
	return (
		<Card w={w} pad={36} radius={24}>
			<div style={{display: 'flex', alignItems: 'center', gap: 14, fontFamily: fonts.ui, fontSize: 32}}>
				<svg width={34} height={34} viewBox="0 0 16 16" fill={pal.muted}>
					<path d="M2 2.5A2.5 2.5 0 0 1 4.5 0h8.75a.75.75 0 0 1 .75.75v12.5a.75.75 0 0 1-.75.75h-2.5a.75.75 0 0 1 0-1.5h1.75v-2h-8a1 1 0 0 0-.714 1.7.75.75 0 1 1-1.072 1.05A2.495 2.495 0 0 1 2 11.5Zm10.5-1h-8a1 1 0 0 0-1 1v6.708A2.486 2.486 0 0 1 4.5 9h8ZM5 12.25a.25.25 0 0 1 .25-.25h3.5a.25.25 0 0 1 .25.25v3.25a.25.25 0 0 1-.4.2l-1.45-1.087a.249.249 0 0 0-.3 0L5.4 15.7a.25.25 0 0 1-.4-.2Z" />
				</svg>
				<span style={{color: pal.accent}}>{owner}</span>
				<span style={{color: pal.muted}}>/</span>
				<span style={{color: pal.accent, fontWeight: 700}}>{name}</span>
				<span style={{marginLeft: 'auto', fontSize: 22, border: `1.5px solid ${pal.panelEdge}`, borderRadius: 999, padding: '4px 14px', color: pal.muted}}>Public</span>
			</div>
			<div style={{fontFamily: fonts.ui, fontSize: 29, lineHeight: 1.4, color: pal.ink, margin: '20px 0'}}>{desc}</div>
			{topics.length > 0 && (
				<div style={{display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 20}}>
					{topics.map((t) => (
						<span key={t} style={{fontFamily: fonts.ui, fontSize: 21, fontWeight: 600, color: pal.accent, background: pal.accentSoft, borderRadius: 999, padding: '6px 16px'}}>
							{t}
						</span>
					))}
				</div>
			)}
			<div style={{display: 'flex', gap: 30, alignItems: 'center', fontFamily: fonts.ui, fontSize: 24, color: pal.muted}}>
				<span style={{display: 'flex', alignItems: 'center', gap: 10}}>
					<span style={{width: 18, height: 18, borderRadius: 9, background: langColor}} />
					{lang}
				</span>
				<span>★ {fmt(stars)}</span>
			</div>
		</Card>
	);
};

type ProfileProps = {w?: number; handle: string; name?: string; bio?: string; posts: string; followers: string; following: string; avatar?: React.ReactNode; followed?: number};

/** The platform this render is for: `npm run render -- <slug> --platform youtube` → 'youtube'. */
export const platform = (): string => String((getInputProps() as {platform?: string}).platform ?? 'instagram');

/** End card #1: the follow. A profile card whose button flips to "Following" on its word —
 *  or, in a YouTube render, the channel header whose Subscribe flips to "Subscribed". */
export const ProfileCard: React.FC<ProfileProps> = (p) => (platform() === 'youtube' ? <ChannelCard w={p.w} name={ACCOUNT.youtube.name} handle={ACCOUNT.youtube.handle} videos={p.posts} bio={p.bio} avatar={p.avatar} subscribed={p.followed} /> : <InstagramCard {...p} />);

/** YouTube's channel header (mobile): avatar, name, @handle · videos, description, Subscribe. */
export const ChannelCard: React.FC<{w?: number; name: string; handle: string; videos: string; bio?: string; avatar?: React.ReactNode; subscribed?: number}> = ({w = 760, name, handle, videos, bio, avatar, subscribed = 0}) => {
	const {pal, fonts} = useKit();
	const a = prog(subscribed, 0, 1, E.out);
	const on = a >= 0.5;
	const dark = pal.mode === 'dark';
	const n = parseInt(videos, 10);
	return (
		<Card w={w} pad={40} radius={36}>
			<div style={{display: 'flex', alignItems: 'center', gap: 34}}>
				<div style={{width: 160, height: 160, flex: 'none', borderRadius: '50%', overflow: 'hidden', background: pal.panel, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 70}}>{avatar ?? '🙂'}</div>
				<div style={{fontFamily: fonts.ui, minWidth: 0}}>
					<div style={{fontWeight: 800, fontSize: 46, lineHeight: 1.1, color: pal.ink, letterSpacing: -0.5}}>{name}</div>
					<div style={{fontSize: 26, color: pal.muted, marginTop: 10}}>
						<span style={{color: pal.ink, fontWeight: 600}}>{handle}</span> · {n === 1 ? '1 video' : `${videos} videos`}
					</div>
				</div>
			</div>
			{bio && (
				<div style={{fontFamily: fonts.ui, fontSize: 27, color: pal.ink, opacity: 0.85, marginTop: 26}}>
					{bio} <span style={{color: pal.muted, fontWeight: 700}}>...more</span>
				</div>
			)}
			<div
				style={{
					marginTop: 30,
					height: 76,
					borderRadius: 38,
					display: 'flex',
					alignItems: 'center',
					justifyContent: 'center',
					gap: 14,
					fontFamily: fonts.ui,
					fontWeight: 700,
					fontSize: 29,
					background: on ? (dark ? '#2a2d35' : '#eef0f3') : dark ? '#f1f1f1' : '#0f0f0f',
					color: on ? pal.ink : dark ? '#0f0f0f' : '#ffffff',
					transform: `scale(${1 - 0.05 * Math.sin(Math.PI * a)})`,
				}}
			>
				{on && (
					<svg width={32} height={32} viewBox="0 0 24 24" fill="none" stroke={pal.ink} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
						<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15L6 16Z" />
						<path d="M10 20.5a2 2 0 0 0 4 0" />
					</svg>
				)}
				{on ? 'Subscribed' : 'Subscribe'}
				{on && (
					<svg width={26} height={26} viewBox="0 0 24 24" fill="none" stroke={pal.ink} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
						<path d="M6 9l6 6 6-6" />
					</svg>
				)}
			</div>
		</Card>
	);
};

const InstagramCard: React.FC<ProfileProps> = ({
	w = 760,
	handle,
	name,
	bio,
	posts,
	followers,
	following,
	avatar,
	followed = 0,
}) => {
	const {pal, fonts} = useKit();
	const a = prog(followed, 0, 1, E.out);
	return (
		<Card w={w} pad={40} radius={36}>
			<div style={{fontFamily: fonts.ui, fontWeight: 700, fontSize: 30, color: pal.ink, marginBottom: 26}}>{handle}</div>
			<div style={{display: 'flex', alignItems: 'center', gap: 34}}>
				<div style={{width: 150, height: 150, borderRadius: '50%', padding: 5, background: 'conic-gradient(from 210deg,#f9ce34,#ee2a7b,#6228d7,#f9ce34)'}}>
					<div style={{width: '100%', height: '100%', borderRadius: '50%', background: pal.panel, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 70, border: `5px solid ${pal.panel}`, boxSizing: 'border-box', overflow: 'hidden'}}>{avatar ?? '🙂'}</div>
				</div>
				{[
					[posts, 'posts'],
					[followers, 'followers'],
					[following, 'following'],
				].map(([v, l]) => (
					<div key={l} style={{flex: 1, textAlign: 'center', fontFamily: fonts.ui}}>
						<div style={{fontWeight: 800, fontSize: 38, color: pal.ink}}>{v}</div>
						<div style={{fontSize: 24, color: pal.muted}}>{l}</div>
					</div>
				))}
			</div>
			{name && <div style={{fontFamily: fonts.ui, fontWeight: 700, fontSize: 28, color: pal.ink, marginTop: 24}}>{name}</div>}
			{bio && <div style={{fontFamily: fonts.ui, fontSize: 26, color: pal.ink, opacity: 0.85, marginTop: 6}}>{bio}</div>}
			<div style={{display: 'flex', gap: 14, marginTop: 28}}>
				<div
					style={{
						flex: 1,
						height: 72,
						borderRadius: 18,
						display: 'flex',
						alignItems: 'center',
						justifyContent: 'center',
						fontFamily: fonts.ui,
						fontWeight: 700,
						fontSize: 28,
						background: a < 0.5 ? '#0095f6' : pal.mode === 'dark' ? '#2a2d35' : '#eef0f3',
						color: a < 0.5 ? '#fff' : pal.ink,
						transform: `scale(${1 - 0.05 * Math.sin(Math.PI * a)})`,
					}}
				>
					{a < 0.5 ? 'Follow' : 'Following ✓'}
				</div>
				<div style={{flex: 1, height: 72, borderRadius: 18, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: fonts.ui, fontWeight: 700, fontSize: 28, background: pal.mode === 'dark' ? '#2a2d35' : '#eef0f3', color: pal.ink}}>
					Message
				</div>
			</div>
		</Card>
	);
};

/** End card #2: "send this to…". A share sheet; one contact gets picked, then Send. */
export const ShareSheet: React.FC<{w?: number; contacts: {name: string; color?: string; emoji?: string}[]; pick?: number; picked?: number; sent?: number; message?: string; typed?: number}> = ({
	w = 860,
	contacts,
	pick = 1,
	picked = 0,
	sent = 0,
	message,
	typed = 0,
}) => {
	const {pal, fonts} = useKit();
	const a = prog(picked, 0, 1, E.back);
	return (
		<Card w={w} pad={34} radius={40}>
			<div style={{width: 80, height: 8, borderRadius: 4, background: pal.panelEdge, margin: '-10px auto 26px'}} />
			<div style={{height: 68, borderRadius: 18, background: pal.mode === 'dark' ? '#23262e' : '#f0f1f4', display: 'flex', alignItems: 'center', padding: '0 22px', fontFamily: fonts.ui, fontSize: 27, color: pal.muted, marginBottom: 30}}>🔍 Search</div>
			<div style={{display: 'flex', justifyContent: 'space-between', marginBottom: 30}}>
				{contacts.map((c, i) => (
					<div key={i} style={{textAlign: 'center', width: (w - 68) / contacts.length}}>
						<div style={{position: 'relative', width: 118, height: 118, margin: '0 auto', borderRadius: '50%', background: c.color ?? '#7c8798', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 58, boxShadow: i === pick && a > 0 ? `0 0 0 ${6 * a}px ${pal.accent}` : undefined}}>
							{c.emoji ?? c.name.slice(0, 1)}
							{i === pick && a > 0 && (
								<div style={{position: 'absolute', right: -4, bottom: -4, width: 44, height: 44, borderRadius: 22, background: pal.accent, color: '#fff', fontSize: 28, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${a})`, border: `4px solid ${pal.panel}`}}>✓</div>
							)}
						</div>
						<div style={{fontFamily: fonts.ui, fontSize: 24, color: pal.ink, marginTop: 12}}>{c.name}</div>
					</div>
				))}
			</div>
			<div style={{fontFamily: fonts.ui, fontSize: 26, color: message && typed > 0 ? pal.ink : pal.muted, marginBottom: 18, minHeight: 34}}>
				{message && typed > 0 ? message.slice(0, Math.round(message.length * clamp01(typed))) : 'Write a message…'}
				{message && typed > 0 && typed < 1 && <span style={{borderLeft: `3px solid ${pal.accent}`, marginLeft: 2}} />}
			</div>
			<div
				style={{
					height: 82,
					borderRadius: 20,
					background: '#0095f6',
					color: '#fff',
					display: 'flex',
					alignItems: 'center',
					justifyContent: 'center',
					fontFamily: fonts.ui,
					fontWeight: 700,
					fontSize: 31,
					opacity: mix(0.45, 1, clamp01(picked * 2)),
					transform: `scale(${1 - 0.05 * Math.sin(Math.PI * clamp01(sent))})`,
				}}
			>
				{sent >= 0.5 ? 'Sent ✓' : 'Send'}
			</div>
		</Card>
	);
};

export const Calendar: React.FC<{w?: number; month: string; year?: number | string; startDay?: number; days?: number; marks?: Record<number, 'x' | 'circle' | 'fill'>; markP?: Record<number, number>}> = ({
	w = 640,
	month,
	year,
	startDay = 0,
	days = 30,
	marks = {},
	markP = {},
}) => {
	const {fonts} = useKit();
	const cell = (w - 60) / 7;
	return (
		<Card w={w} pad={30} radius={26} style={{background: '#fdfdfc', color: '#111'}}>
			<div style={{background: '#e5484d', margin: '-30px -30px 20px', padding: '20px 30px', color: '#fff', fontFamily: fonts.caption, fontWeight: 800, fontSize: 40, letterSpacing: '0.06em', display: 'flex', justifyContent: 'space-between'}}>
				<span>{month.toUpperCase()}</span>
				<span style={{opacity: 0.85}}>{year}</span>
			</div>
			<div style={{display: 'grid', gridTemplateColumns: `repeat(7, ${cell}px)`, rowGap: 6}}>
				{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
					<div key={i} style={{textAlign: 'center', fontFamily: fonts.ui, fontWeight: 700, fontSize: 22, color: '#888'}}>
						{d}
					</div>
				))}
				{Array.from({length: startDay}).map((_, i) => (
					<div key={`e${i}`} />
				))}
				{Array.from({length: days}).map((_, i) => {
					const d = i + 1;
					const m = marks[d];
					const p = markP[d] ?? 1;
					return (
						<div key={d} style={{position: 'relative', height: cell * 0.82, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: fonts.ui, fontSize: 28, fontWeight: 600, color: m === 'fill' ? '#fff' : '#222'}}>
							{m === 'fill' && <div style={{position: 'absolute', width: cell * 0.78, height: cell * 0.78, borderRadius: '50%', background: '#e5484d', transform: `scale(${p})`}} />}
							{m === 'circle' && <div style={{position: 'absolute', width: cell * 0.82, height: cell * 0.82, borderRadius: '50%', border: '4px solid #e5484d', transform: `scale(${mix(1.4, 1, p)})`, opacity: p}} />}
							<span style={{position: 'relative'}}>{d}</span>
							{m === 'x' && (
								<svg style={{position: 'absolute'}} width={cell * 0.7} height={cell * 0.7} viewBox="0 0 10 10">
									<path d={`M 1 1 L ${1 + 8 * clamp01(p * 2)} ${1 + 8 * clamp01(p * 2)}`} stroke="#e5484d" strokeWidth={1.3} strokeLinecap="round" />
									<path d={`M 9 1 L ${9 - 8 * clamp01(p * 2 - 1)} ${1 + 8 * clamp01(p * 2 - 1)}`} stroke="#e5484d" strokeWidth={1.3} strokeLinecap="round" />
								</svg>
							)}
						</div>
					);
				})}
			</div>
		</Card>
	);
};

export const StatCard: React.FC<{w?: number; value: string; label: string; delta?: string; deltaColor?: string; icon?: React.ReactNode}> = ({w = 420, value, label, delta, deltaColor, icon}) => {
	const {pal, fonts} = useKit();
	return (
		<Card w={w} pad={30} radius={28}>
			<div style={{display: 'flex', alignItems: 'center', gap: 12, fontFamily: fonts.caption, fontWeight: 800, fontSize: 21, letterSpacing: '0.14em', textTransform: 'uppercase', color: pal.muted}}>
				{icon}
				{label}
			</div>
			<div style={{fontFamily: fonts.mono, fontWeight: 800, fontSize: 76, color: pal.ink, marginTop: 10, fontVariantNumeric: 'tabular-nums'}}>{value}</div>
			{delta && <div style={{fontFamily: fonts.ui, fontWeight: 700, fontSize: 26, color: deltaColor ?? pal.ok, marginTop: 6}}>{delta}</div>}
		</Card>
	);
};
