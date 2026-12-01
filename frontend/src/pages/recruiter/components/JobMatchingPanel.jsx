import React, { useState, useMemo } from 'react';
import PropTypes from 'prop-types';
import { Stack, Form, Button, Alert, Spinner } from 'react-bootstrap';
import { Search, X, Check } from 'lucide-react';

/* =========================================
   DESIGN TOKENS (CSS variable global + fallback)
   ========================================= */
const C = {
	primary: 'var(--color-primary, #00699e)',
	primaryDeep: 'var(--bahama-blue-700, #0369a1)',
	primarySoft: 'var(--bahama-blue-50, #f0f9ff)',
	primarySoft2: 'var(--bahama-blue-100, #e0f2fe)',
	primaryBorder: 'var(--bahama-blue-200, #bae6fd)',
	text: 'var(--text, #0f172a)',
	muted: 'var(--text-muted, #64748b)',
	border: 'var(--color-border, #6680ac56)',
	neutralBg: 'var(--neutral-bg, #f1f5f9)',
	neutralBorder: 'var(--neutral-border, #dae0eb)',
	danger: 'var(--error-text, #dc2626)',
	white: '#ffffff',
};

const RADIUS = {
	sm: 'var(--radius-sm, 6px)',
	md: 'var(--radius-md, 8px)',
	lg: 'var(--radius-lg, 16px)',
	full: 'var(--radius-full, 9999px)',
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
				aria-label="Cari nama skill"
				placeholder="Cari skill..."
				value={value}
				onChange={(e) => onChange(e.target.value)}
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
					onClick={() => onChange('')}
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
   SELECTED CHIP
   ========================================= */
const SelectedChip = ({ skill, onRemove }) => (
	<span
		style={{
			display: 'inline-flex',
			alignItems: 'center',
			gap: 6,
			padding: '3px 5px 3px 10px',
			fontSize: 12,
			fontWeight: 600,
			lineHeight: 1.4,
			borderRadius: RADIUS.full,
			backgroundColor: C.primarySoft2,
			color: C.primaryDeep,
			border: `1px solid ${C.primaryBorder}`,
		}}
	>
		{skill.name}
		<button
			type="button"
			aria-label={`Hapus skill ${skill.name}`}
			onClick={() => onRemove?.(skill.id)}
			style={{
				display: 'inline-flex',
				alignItems: 'center',
				justifyContent: 'center',
				width: 16,
				height: 16,
				padding: 0,
				border: 'none',
				borderRadius: '50%',
				backgroundColor: C.primaryBorder,
				color: C.primaryDeep,
				cursor: 'pointer',
			}}
		>
			<X size={10} strokeWidth={3} />
		</button>
	</span>
);

/* =========================================
   SKILL LIST
   ========================================= */
const SkillRow = ({ skill, isSelected, onToggle }) => {
	const [hover, setHover] = useState(false);
	const [focus, setFocus] = useState(false);
	const matchCount = skill.matched_candidates_count ?? 0;

	let bg = 'transparent';
	if (isSelected) bg = C.primarySoft;
	if (hover) bg = isSelected ? C.primarySoft2 : C.neutralBg;

	return (
		<button
			type="button"
			aria-pressed={isSelected}
			onClick={() => onToggle?.(skill)}
			onMouseEnter={() => setHover(true)}
			onMouseLeave={() => setHover(false)}
			onFocus={() => setFocus(true)}
			onBlur={() => setFocus(false)}
			title={skill.category ? `${skill.name} · ${skill.category}` : skill.name}
			style={{
				width: '100%',
				display: 'flex',
				alignItems: 'center',
				justifyContent: 'space-between',
				gap: 10,
				padding: '7px 10px',
				border: 'none',
				borderRadius: RADIUS.sm,
				outline: focus ? `2px solid ${C.primaryBorder}` : 'none',
				outlineOffset: -2,
				textAlign: 'left',
				cursor: 'pointer',
				fontSize: 13,
				lineHeight: 1.4,
				fontWeight: isSelected ? 600 : 500,
				color: isSelected ? C.primaryDeep : C.text,
				backgroundColor: bg,
				transition: 'background-color 0.12s ease',
			}}
		>
			<span style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
				<span
					aria-hidden="true"
					style={{
						display: 'inline-flex',
						alignItems: 'center',
						justifyContent: 'center',
						flexShrink: 0,
						width: 16,
						height: 16,
						borderRadius: 4,
						backgroundColor: isSelected ? C.primary : C.white,
						border: `1.5px solid ${isSelected ? C.primary : '#cbd5e1'}`,
						color: C.white,
						transition: 'all 0.12s ease',
					}}
				>
					{isSelected && <Check size={11} strokeWidth={3.5} />}
				</span>
				<span
					style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
				>
					{skill.name}
				</span>
			</span>

			<span
				title={`${matchCount} kandidat memiliki skill ini`}
				style={{
					flexShrink: 0,
					fontSize: 12,
					fontWeight: 600,
					fontVariantNumeric: 'tabular-nums',
					color: isSelected ? C.primaryDeep : C.muted,
				}}
			>
				{matchCount}
			</span>
		</button>
	);
};

const SkillList = ({ skills, selectedIds, loading, onToggle }) => {
	const box = {
		border: `1px solid ${C.neutralBorder}`,
		borderRadius: RADIUS.md,
		backgroundColor: C.white,
	};

	if (loading) {
		return (
			<Stack
				direction="horizontal"
				gap={2}
				className="justify-content-center align-items-center"
				style={{ ...box, height: 140, fontSize: 13, color: C.muted }}
			>
				<Spinner animation="border" size="sm" />
				Memuat skill...
			</Stack>
		);
	}

	if (skills.length === 0) {
		return (
			<Stack
				gap={1}
				className="justify-content-center align-items-center text-center"
				style={{ ...box, height: 140, padding: 16, fontSize: 13, color: C.muted }}
			>
				<Search size={18} aria-hidden="true" style={{ opacity: 0.5 }} />
				<span>Skill tidak ditemukan.</span>
				<span style={{ fontSize: 12, opacity: 0.8 }}>
					Coba kata kunci atau kategori lain.
				</span>
			</Stack>
		);
	}

	return (
		<div
			role="group"
			aria-label="Daftar skill"
			style={{
				...box,
				padding: 4,
				maxHeight: 264,
				overflowY: 'auto',
				scrollbarWidth: 'thin',
				display: 'flex',
				flexDirection: 'column',
				gap: 2,
			}}
		>
			{skills.map((skill) => (
				<SkillRow
					key={skill.id}
					skill={skill}
					isSelected={selectedIds.has(Number(skill.id))}
					onToggle={onToggle}
				/>
			))}
		</div>
	);
};

/* =========================================
   MAIN PANEL
   ========================================= */
/**
 * JobMatchingPanel
 * Sidebar kriteria lowongan: pilih skill, kandidat cocok auto-update.
 */
const JobMatchingPanel = ({
	// jobTitle = '',
	// onJobTitleChange,
	availableSkills = [],
	loadingSkills = false,
	skillsError = null,
	requiredSkills = [],
	onToggleSkill,
	onRemoveSkill,
	onResetSkills,
	matching = false,
	matchError = null,
	isMatchingActive = false,
	matchCount = 0,
}) => {
	const [searchSkill, setSearchSkill] = useState('');
	const [selectedCategory, setSelectedCategory] = useState('ALL');

	// Kategori + jumlah skill per kategori
	const categories = useMemo(() => {
		const map = new Map();
		availableSkills.forEach((skill) => {
			const cat = skill.category?.trim();
			if (cat) map.set(cat, (map.get(cat) ?? 0) + 1);
		});
		return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
	}, [availableSkills]);

	const filteredSkills = useMemo(() => {
		const query = searchSkill.trim().toLowerCase();

		return availableSkills
			.filter((skill) => {
				const matchesQuery = !query || skill.name?.toLowerCase().includes(query);
				const matchesCategory =
					selectedCategory === 'ALL' || skill.category?.trim() === selectedCategory;
				return matchesQuery && matchesCategory;
			})
			.sort((a, b) => {
				const diff = (b.matched_candidates_count ?? 0) - (a.matched_candidates_count ?? 0);
				return diff !== 0 ? diff : (a.name || '').localeCompare(b.name || '');
			});
	}, [availableSkills, searchSkill, selectedCategory]);

	const selectedIds = useMemo(
		() => new Set(requiredSkills.map((s) => Number(s.id))),
		[requiredSkills],
	);

	const errorMessage = matchError || skillsError;
	const hasSelection = requiredSkills.length > 0;

	return (
		// div biasa (bukan Card) supaya tidak kena padding/style global .card
		<div
			className="mb-3"
			style={{
				backgroundColor: C.white,
				border: `1px solid ${C.border}`,
				borderRadius: RADIUS.lg,
				boxShadow: '0 1px 3px rgba(15, 23, 42, 0.06)',
				overflow: 'hidden',
				lineHeight: 1.4,
			}}
		>
			{/* BODY */}
			<Stack gap={3} style={{ padding: 16 }}>
				{/* Header */}
				<Stack direction="horizontal" gap={2} className="align-items-start">
					<div className="me-auto">
						<div style={{ fontSize: 15, fontWeight: 700, color: C.text }}>
							Job Matching
						</div>
						<div style={{ ...caption, marginTop: 2 }}>
							Pilih skill untuk mencari kandidat.
						</div>
					</div>

					{hasSelection && (
						<Button
							variant="link"
							size="sm"
							onClick={onResetSkills}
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

				{/* Error */}
				{errorMessage && (
					<Alert
						variant="danger"
						role="alert"
						style={{
							margin: 0,
							padding: '8px 12px',
							fontSize: 12,
							borderRadius: RADIUS.md,
						}}
					>
						{errorMessage}
					</Alert>
				)}

				{/* Job title (di-comment; uncomment juga props di destructuring & propTypes)
        <Form.Group controlId="jm-job-title">
          <Form.Label style={caption}>Posisi Pekerjaan (Opsional)</Form.Label>
          <Form.Control
            size="sm"
            type="text"
            placeholder="Misal: Software Engineer..."
            value={jobTitle}
            onChange={(e) => onJobTitleChange?.(e.target.value)}
            style={{ fontSize: 13, borderRadius: RADIUS.md }}
          />
        </Form.Group>
        */}

				{/* Skill terpilih (hanya kalau ada) */}
				{hasSelection && (
					<div>
						<div style={{ ...caption, marginBottom: 6 }}>
							Skill dipilih ({requiredSkills.length})
						</div>
						<Stack direction="horizontal" gap={2} style={{ flexWrap: 'wrap' }}>
							{requiredSkills.map((skill) => (
								<SelectedChip
									key={skill.id}
									skill={skill}
									onRemove={onRemoveSkill}
								/>
							))}
						</Stack>
					</div>
				)}

				{/* Search + kategori */}
				<Stack gap={2}>
					<SearchBox value={searchSkill} onChange={setSearchSkill} />

					{categories.length > 0 && (
						<Form.Select
							aria-label="Filter kategori skill"
							value={selectedCategory}
							onChange={(e) => setSelectedCategory(e.target.value)}
							style={{
								height: 38,
								fontSize: 13,
								color: C.text,
								borderRadius: RADIUS.md,
								borderColor: C.neutralBorder,
								boxShadow: 'none',
							}}
						>
							<option value="ALL">Semua kategori ({availableSkills.length})</option>
							{categories.map(([cat, count]) => (
								<option key={cat} value={cat}>
									{cat} ({count})
								</option>
							))}
						</Form.Select>
					)}
				</Stack>

				{/* Daftar skill */}
				<div>
					<Stack
						direction="horizontal"
						className="justify-content-between"
						style={{ ...caption, fontSize: 11.5, marginBottom: 6, padding: '0 10px' }}
					>
						<span>{filteredSkills.length} skill</span>
						<span>Kandidat</span>
					</Stack>

					<SkillList
						skills={filteredSkills}
						selectedIds={selectedIds}
						loading={loadingSkills}
						onToggle={onToggleSkill}
					/>
				</div>
			</Stack>
		</div>
	);
};

JobMatchingPanel.propTypes = {
	// jobTitle: PropTypes.string,
	// onJobTitleChange: PropTypes.func,
	availableSkills: PropTypes.arrayOf(
		PropTypes.shape({
			id: PropTypes.oneOfType([PropTypes.number, PropTypes.string]).isRequired,
			name: PropTypes.string,
			category: PropTypes.string,
			matched_candidates_count: PropTypes.number,
		}),
	),
	loadingSkills: PropTypes.bool,
	skillsError: PropTypes.string,
	requiredSkills: PropTypes.array,
	onToggleSkill: PropTypes.func,
	onRemoveSkill: PropTypes.func,
	onResetSkills: PropTypes.func,
	matching: PropTypes.bool,
	matchError: PropTypes.string,
	isMatchingActive: PropTypes.bool,
	matchCount: PropTypes.number,
};

export default JobMatchingPanel;
