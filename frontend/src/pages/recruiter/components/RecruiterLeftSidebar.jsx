import React from 'react';
import LogoIcon from '@/assets/images/logo/icon.svg';
import CandidateFilters from './CandidateFilters';
import JobMatchingPanel from './JobMatchingPanel';

/**
 * RecruiterLeftSidebar
 * Sidebar kiri: profil rekruter, filter kandidat, dan panel Job Matching.
 */
const RecruiterLeftSidebar = ({
	user,
	stats = {},
	// Filter Props
	search = '',
	onSearchChange,
	tier = 'ALL',
	onTierChange,
	sbtOnly = false,
	onSbtOnlyChange,
	onResetFilters,
	// Job Matching Props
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
	const userName = user?.name || 'Tim Rekruter';
	const initials =
		userName
			.split(' ')
			.filter(Boolean)
			.map((n) => n[0])
			.slice(0, 2)
			.join('')
			.toUpperCase() || 'TR';

	return (
		// Tanpa class .recruiter-left-col: tidak ada max-height / overflow / sticky,
		// jadi scrollbar internal hilang dan sidebar ikut scroll halaman.
		<div style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
			{/* Profil rekruter + statistik */}
			<div className="clean-card" style={{ marginBottom: 0 }}>
				<div className="recruiter-user-box">
					<div className="recruiter-avatar-circle">{initials}</div>
					<div style={{ minWidth: 0 }}>
						<div className="recruiter-user-name text-truncate">{userName}</div>
						<div
							className="recruiter-user-role"
							style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}
						>
							<img
								src={LogoIcon}
								alt=""
								aria-hidden="true"
								style={{ width: 13, height: 13, flexShrink: 0 }}
							/>
							<span>Portal Rekruter KampusX</span>
						</div>
					</div>
				</div>

				<div
					style={{
						display: 'flex',
						justifyContent: 'space-between',
						alignItems: 'center',
						gap: 12,
						padding: '12px 16px',
						backgroundColor: '#f8fafc',
						fontSize: 13,
					}}
				>
					<div>
						<div style={{ fontSize: 11, color: '#64748b' }}>Total Talenta</div>
						<strong style={{ color: '#0f172a' }}>
							{stats.total_candidates || 0} Mahasiswa
						</strong>
					</div>
					<div style={{ textAlign: 'right' }}>
						<div style={{ fontSize: 11, color: '#64748b' }}>
							Kredensial Terverifikasi
						</div>
						<strong style={{ color: '#059669' }}>
							{stats.total_verified_credentials || 0} Terbit
						</strong>
					</div>
				</div>
			</div>

			<CandidateFilters
				search={search}
				onSearchChange={onSearchChange}
				tier={tier}
				onTierChange={onTierChange}
				sbtOnly={sbtOnly}
				onSbtOnlyChange={onSbtOnlyChange}
				onReset={onResetFilters}
			/>

			<JobMatchingPanel
				availableSkills={availableSkills}
				loadingSkills={loadingSkills}
				skillsError={skillsError}
				requiredSkills={requiredSkills}
				onToggleSkill={onToggleSkill}
				onRemoveSkill={onRemoveSkill}
				onResetSkills={onResetSkills}
				matching={matching}
				matchError={matchError}
				isMatchingActive={isMatchingActive}
				matchCount={matchCount}
			/>
		</div>
	);
};

export default RecruiterLeftSidebar;
