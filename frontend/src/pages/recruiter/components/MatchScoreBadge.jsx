import React from 'react';
import PropTypes from 'prop-types';
import { Stack } from 'react-bootstrap';
import { Sparkles } from 'lucide-react';

/**
 * Konfigurasi tier berdasarkan skor.
 * Warna memakai CSS variable global (semantic states) dengan fallback hex.
 */
const TIERS = {
	high: {
		label: 'Kecocokan tinggi',
		bg: 'var(--success-bg, #dcfce7)',
		border: 'var(--success-border-color, #6da380)',
		color: 'var(--success-text, #166534)',
	},
	medium: {
		label: 'Kecocokan sedang',
		bg: 'var(--warning-bg, #fef3c7)',
		border: 'var(--warning-border, #d9c266)',
		color: 'var(--warning-heading, #92400e)',
	},
	low: {
		label: 'Kecocokan rendah',
		bg: 'var(--neutral-bg, #f1f5f9)',
		border: 'var(--neutral-border, #dae0eb)',
		color: 'var(--neutral-text, #64748b)',
	},
};

const SIZES = {
	sm: { padding: '2px 8px', fontSize: 11, icon: 11, gap: 4, verdict: 10 },
	md: { padding: '4px 12px', fontSize: 13, icon: 13, gap: 6, verdict: 10.5 },
};

const getTier = (score) => {
	if (score >= 75) return TIERS.high;
	if (score >= 50) return TIERS.medium;
	return TIERS.low;
};

/**
 * MatchScoreBadge
 * Menampilkan persentase kecocokan kualifikasi (Cosine Similarity).
 *
 * @param {number|string} score   Skor 0-100
 * @param {string}        verdict Keterangan singkat di bawah pill (opsional)
 * @param {'sm'|'md'}     size    Ukuran pill
 */
const MatchScoreBadge = ({ score, verdict, size = 'md' }) => {
	if (score === null || score === undefined) return null;

	const parsed = parseFloat(score);
	if (Number.isNaN(parsed)) return null;

	// Clamp 0-100 dan bulatkan max 1 desimal agar tampilan rapi
	const numScore = Math.round(Math.min(100, Math.max(0, parsed)) * 10) / 10;

	const tier = getTier(numScore);
	const s = SIZES[size] ?? SIZES.md;

	return (
		<Stack
			gap={1}
			className="align-items-end d-inline-flex"
			role="status"
			aria-label={`${numScore}% match. ${tier.label}`}
			title={tier.label}
		>
			<div
				style={{
					display: 'inline-flex',
					alignItems: 'center',
					gap: s.gap,
					padding: s.padding,
					fontSize: s.fontSize,
					fontWeight: 600,
					lineHeight: 1.4,
					letterSpacing: '0.01em',
					whiteSpace: 'nowrap',
					borderRadius: 'var(--radius-full, 9999px)',
					backgroundColor: tier.bg,
					color: tier.color,
					border: `1px solid ${tier.border}`,
				}}
			>
				<Sparkles size={s.icon} aria-hidden="true" />
				<span>{numScore}% Match</span>
			</div>

			{verdict && (
				<span
					style={{
						fontSize: s.verdict,
						color: 'var(--text-muted, #64748b)',
						lineHeight: 1.3,
						textAlign: 'right',
						maxWidth: 180,
					}}
				>
					{verdict}
				</span>
			)}
		</Stack>
	);
};

MatchScoreBadge.propTypes = {
	score: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
	verdict: PropTypes.string,
	size: PropTypes.oneOf(['sm', 'md']),
};

export default MatchScoreBadge;
