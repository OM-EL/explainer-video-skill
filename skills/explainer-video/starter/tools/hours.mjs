#!/usr/bin/env node
// Price → work time, with the derived-math block for facts.md (exact value, back-check, spoken form).
// The wage is always given on the command line or in the table, with its source: wages go stale, so there are no
// built-in defaults. See the skill's references/money-in-hours.md for which wage to pick and how to label it.
//
//   node tools/hours.mjs 98 --hourly 16.075 --wage-label "full-time teen job, BLS CPS 2025 (16–19)"
//   node tools/hours.mjs 98 --weekly 643 [--week-hours 40]                 weekly pay ÷ hours per week
//   node tools/hours.mjs 1299 --monthly 4100 [--workdays 21.7] [--day-hours 8]
//   node tools/hours.mjs --table reels/<slug>/countries.json             one price in many countries
//
// countries.json: {"item": "…", "price_date": "2026-11-12", "workdays": 21.7, "rows": [
//   {"country": "CH", "price_local": 899, "currency": "CHF", "wage_month_local": 6900, "wage": "net" | "gross",
//    "wage_year": 2025, "price_source": "…", "wage_source": "…"}, …]}
// Days = local price ÷ (local monthly wage ÷ workdays): no exchange rate needed, so no mixed-date FX error.
import fs from 'node:fs';
import {args, die} from './lib/common.mjs';

const {pos, flags} = args();
const num = (v, name) => {
	const n = parseFloat(String(v).replace(/[, _]/g, ''));
	if (!Number.isFinite(n) || n <= 0) die(`${name} must be a positive number (got "${v}")`);
	return n;
};
const f = (n, d = 2) => n.toLocaleString('en-US', {maximumFractionDigits: d, minimumFractionDigits: 0});

/** how a person would say a duration in hours: "about 13 hours", "1 h 41 min", "almost 4 hours", "45 minutes" */
export function spoken(h) {
	if (h < 1) {
		const m = h * 60;
		return m < 1 ? `${f(m * 60, 0)} seconds` : `about ${f(Math.round(m), 0)} minutes`;
	}
	const near = Math.round(h);
	const off = (h - near) / near;
	if (h >= 10) return off < -0.03 ? `almost ${f(near, 0)} hours` : off > 0.03 ? `over ${f(Math.floor(h), 0)} hours` : `about ${f(near, 0)} hours`;
	if (Math.abs(off) <= 0.02) return `about ${near === 1 ? 'an hour' : `${near} hours`}`;
	if (off < 0 && off >= -0.06) return `almost ${near === 1 ? 'an hour' : `${near} hours`}`;
	const hh = Math.floor(h);
	const mm = Math.round((h - hh) * 60);
	return mm === 60 ? `${hh + 1} h` : `${hh} h ${mm} min`;
}

if (flags.table) {
	const T = JSON.parse(fs.readFileSync(String(flags.table), 'utf8'));
	const wd = num(T.workdays ?? flags.workdays ?? 21.7, 'workdays');
	const dh = num(T.day_hours ?? flags['day-hours'] ?? 8, 'day hours');
	const rows = T.rows.map((r) => {
		const daily = num(r.wage_month_local, `${r.country} wage`) / wd;
		const days = num(r.price_local, `${r.country} price`) / daily;
		return {...r, days, hours: days * dh, weeks: days / 5};
	});
	rows.sort((a, b) => a.days - b.days);
	const kinds = new Set(rows.map((r) => r.wage));
	const years = new Set(rows.map((r) => r.wage_year));
	console.log(`## Derived math: ${T.item ?? 'item'} in work time (price date ${T.price_date ?? '?'})`);
	console.log(`days = local price ÷ (local monthly ${[...kinds].join('/')} wage ÷ ${wd} workdays); hours = days × ${dh}\n`);
	console.log('| Country | Price | Wage / month | Days | Hours | Spoken |');
	console.log('|---|---|---|---|---|---|');
	for (const r of rows) console.log(`| ${r.country} | ${f(r.price_local)} ${r.currency ?? ''} | ${f(r.wage_month_local)} (${r.wage ?? '?'}, ${r.wage_year ?? '?'}) | ${f(r.days, 1)} | ${f(r.hours, 0)} | ${r.days < 1 ? spoken(r.hours) : `${f(r.days, 1)} days`} |`);
	const ratio = rows[rows.length - 1].days / rows[0].days;
	const fr = ratio - Math.floor(ratio);
console.log(`\nratio ${rows[rows.length - 1].country} ÷ ${rows[0].country} = ${f(ratio, 2)} → say "${fr > 0.25 && fr < 0.75 ? `over ${Math.floor(ratio)}` : `about ${Math.round(ratio)}`} times the work"`);
	if (kinds.size > 1 || kinds.has(undefined)) console.log('⚠ mixed or missing wage kinds (net vs gross): use one kind for every row and say which on screen');
	if (years.size > 1) console.log(`⚠ wage years differ (${[...years].join(', ')}): note it in the caveats, or find same-year figures`);
	if (T.price_date && [...years].some((y) => y && String(T.price_date).slice(0, 4) - y > 1)) console.log('⚠ a wage is more than a year older than the prices: say "latest available pay" and give the years in the description');
	process.exit(0);
}

const amount = num(pos[0] ?? die('usage: node tools/hours.mjs <amount> --hourly <rate> | --weekly <pay> | --monthly <pay>  (or --table file.json)'), 'amount');
let hourly;
let how;
if (flags.hourly) {
	hourly = num(flags.hourly, '--hourly');
	how = `${f(hourly, 4)} per hour`;
} else if (flags.weekly) {
	const wh = num(flags['week-hours'] ?? 40, '--week-hours');
	hourly = num(flags.weekly, '--weekly') / wh;
	how = `${f(num(flags.weekly, '--weekly'))} a week ÷ ${wh} h = ${f(hourly, 4)} per hour`;
} else if (flags.monthly) {
	const wd = num(flags.workdays ?? 21.7, '--workdays');
	const dh = num(flags['day-hours'] ?? 8, '--day-hours');
	hourly = num(flags.monthly, '--monthly') / wd / dh;
	how = `${f(num(flags.monthly, '--monthly'))} a month ÷ ${wd} workdays ÷ ${dh} h = ${f(hourly, 4)} per hour`;
} else die('give the wage: --hourly <rate>, --weekly <pay> or --monthly <pay> (with its source in --wage-label)');

const h = amount / hourly;
const label = flags['wage-label'] ? ` (${flags['wage-label']})` : '';
const hh = Math.floor(h);
const mm = Math.round((h - hh) * 60);
console.log(`## Derived math`);
console.log(`wage: ${how}${label}`);
console.log(`hours = ${f(amount)} ÷ ${f(hourly, 4)} = ${f(h, 4)} h  (= ${hh} h ${mm} min = ${f(h * 60, 1)} min)`);
console.log(`workdays (8 h) = ${f(h / 8, 2)} · full-time weeks (40 h) = ${f(h / 40, 2)} · working years (2,080 h) = ${f(h / 2080, 3)}`);
console.log(`back-check: ${f(h, 4)} h × ${f(hourly, 4)} = ${f(h * hourly)} ✓`);
if (flags.hourly && String(flags.hourly).split('.')[1]?.length > 2) {
	const shown = Math.round(hourly * 100) / 100;
	const h2 = amount / shown;
	const same = f(h2, 1) === f(h, 1);
	console.log(`display rate ${f(shown)} → ${f(h2, 4)} h: ${same ? 'same to one decimal ✓' : '⚠ differs at one decimal: show more digits of the rate, or round the result less'}`);
}
console.log(`spoken: "${spoken(h)}" · on screen: ${h < 1 ? `${mm} min` : h < 10 ? `${hh} h ${mm} min` : `${f(h, 0)} h`} (with the formula in the footnote: "÷ ${f(hourly)}/h${label ? ', ' + flags['wage-label'] : ''}")`);
console.log(`label it: before taxes; say whose pay ("a full-time teen job", "typical pay in that job"), never "you"`);
