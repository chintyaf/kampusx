import React, { useState } from 'react';
import PropTypes from 'prop-types';
import { Form, Stack, Button } from 'react-bootstrap';
import { Search, X, ShieldCheck } from 'lucide-react';

/* =========================================
   DESIGN TOKENS (sama dengan JobMatchingPanel)
   ========================================= */
const C = {
	primary: 'var(--color-primary, #00699e)',
	primarySoft2: 'var(--bahama-blue-100, #e0f2fe)',
	text: 'var(--text, #0f172a)',
	muted: 'var(--text-muted, #64748b)',
	border: 'var(--color-border, #6680ac56)',
	neutralBg: 'var(--neutral-bg, #f1f5f9)',
	neutralBorder: 'var(--neutral-border, #dae0eb)',
	danger: 'var(--error-text, #dc2626)',
	success: 'var(--success-text, #166534)',
	white: '#ffffff',
};

const RADIUS = {
	md: 'var(--radius-md, 8px)',
	lg: 'var(--radius-lg, 16px)',
};

const caption = { fontSize: 12, fontWeight: 500, color: C.muted, lineHeight: 1.4 };

/* =========================================
   SEARCH BOX (satu kotak utuh)
   ========================================= */
const SearchBox = ({ value, onChange }) => {
	const [focus, setFocus] = useState(false);

	return (
		<div
			style={{
				display: 'flex',
				alignItems: 'center',
				gap: 8,
				height: 38,
				padding: '0 10px',
				backgroundColor: C.white,
				borderRadius: RADIUS.md,
				border: `1px solid ${focus ? C.primary : C.neutralBorder}`,
				boxShadow: focus ? `0 0 0 3px ${C.primarySoft2}` : 'none',
				transition: 'border-color 0.15s ease, box-shadow 0.15s ease',
			}}
		>
			<Search size={15} color="#64748b" aria-hidden="true" style={{ flexShrink: 0 }} />

			<Form.Control
				type="text"
				aria-label="Cari nama atau email"
				placeholder="Cari nama atau email..."
				value={value}
				onChange={(e) => onChange?.(e.target.value)}
				onFocus={() => setFocus(true)}
				onBlur={() => setFocus(false)}
				style={{
					flex: 1,
					minWidth: 0,
					height: '100%',
					padding: 0,
					border: 'none',
					borderRadius: 0,
					boxShadow: 'none',
					background: 'transparent',
					fontSize: 13,
					color: C.text,
				}}
			/>

			{value && (
				<button
					type="button"
					aria-label="Hapus pencarian"
					onClick={() => onChange?.('')}
					style={{
						display: 'inline-flex',
						alignItems: 'center',
						justifyContent: 'center',
						flexShrink: 0,
						width: 20,
						height: 20,
						padding: 0,
						border: 'none',
						borderRadius: '50%',
						backgroundColor: C.neutralBg,
						color: C.muted,
						cursor: 'pointer',
					}}
				>
					<X size={12} strokeWidth={2.5} />
				</button>
			)}
		</div>
	);
};

/* =========================================
   MAIN
   ========================================= */
/**
 * CandidateFilters
 * Filter kandidat ringkas (hanya parameter yang didukung backend).
 */
const CandidateFilters = ({
	search = '',
	onSearchChange,
	tier = 'ALL',
	onTierChange,
	sbtOnly = false,
	onSbtOnlyChange,
	onReset,
}) => {
	const hasActiveFilter = Boolean(search) || tier !== 'ALL' || sbtOnly;

	return (
		<div
			style={{
				backgroundColor: C.white,
				border: `1px solid ${C.border}`,
				borderRadius: RADIUS.lg,
				boxShadow: '0 1px 3px rgba(15, 23, 42, 0.06)',
				overflow: 'hidden',
				lineHeight: 1.4,
			}}
		>
			<Stack gap={3} style={{ padding: 16 }}>
				{/* Header */}
				<Stack direction="horizontal" gap={2} className="align-items-start">
					<div className="me-auto">
						<div style={{ fontSize: 15, fontWeight: 700, color: C.text }}>
							Filter Kandidat
						</div>
						<div style={{ ...caption, marginTop: 2 }}>Persempit daftar talenta.</div>
					</div>

					{hasActiveFilter && (
						<Button
							variant="link"
							size="sm"
							onClick={onReset}
							style={{
								padding: 0,
								fontSize: 12,
								fontWeight: 600,
								color: C.danger,
								textDecoration: 'none',
								whiteSpace: 'nowrap',
							}}
						>
							Reset
						</Button>
					)}
				</Stack>

				{/* Search */}
				<SearchBox value={search} onChange={onSearchChange} />

				{/* Tier */}
				<Form.Group controlId="cf-tier">
					<Form.Label style={{ ...caption, marginBottom: 6 }}>
						Tingkat Pencapaian (Tier)
					</Form.Label>
					<Form.Select
						value={tier}
						onChange={(e) => onTierChange?.(e.target.value)}
						style={{
							height: 38,
							fontSize: 13,
							color: C.text,
							borderRadius: RADIUS.md,
							borderColor: C.neutralBorder,
							boxShadow: 'none',
						}}
					>
						<option value="ALL">Semua Tier</option>
						<option value="Silver">Tier Silver</option>
						<option value="Gold">Tier Gold</option>
						<option value="Platinum">Tier Platinum</option>
					</Form.Select>
				</Form.Group>

				{/* Verified credential switch */}
				<div
					style={{
						display: 'flex',
						alignItems: 'center',
						minHeight: 42,
						padding: '0 12px',
						border: `1px solid ${C.neutralBorder}`,
						borderRadius: RADIUS.md,
						backgroundColor: sbtOnly ? 'var(--bahama-blue-50, #f0f9ff)' : C.white,
						transition: 'background-color 0.15s ease',
					}}
				>
					<Form.Check
						type="switch"
						id="recruiter-sbt-filter-switch"
						className="m-0 w-100 d-flex align-items-center"
						label={
							<span
								style={{
									display: 'inline-flex',
									alignItems: 'center',
									gap: 6,
									fontSize: 13,
									fontWeight: 500,
									color: C.text,
								}}
							>
								<ShieldCheck size={14} color={C.success} aria-hidden="true" />
								Kredensial Terverifikasi
							</span>
						}
						checked={sbtOnly}
						onChange={(e) => onSbtOnlyChange?.(e.target.checked)}
					/>
				</div>
			</Stack>
		</div>
	);
};

CandidateFilters.propTypes = {
	search: PropTypes.string,
	onSearchChange: PropTypes.func,
	tier: PropTypes.string,
	onTierChange: PropTypes.func,
	sbtOnly: PropTypes.bool,
	onSbtOnlyChange: PropTypes.func,
	onReset: PropTypes.func,
};

export default CandidateFilters;
