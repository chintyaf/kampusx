import React from 'react';
import { useNavigate } from 'react-router-dom';
import Icon from './Icon';

// Status pengiriman payload kredensial ke modul Smart Contract.
const CREDENTIAL_STATUS = {
	recorded: { label: 'Tercatat', tone: 'success', icon: 'shield' },
	processing: { label: 'Diproses', tone: 'warning', icon: 'link' },
	pending: { label: 'Menunggu', tone: 'neutral', icon: 'clock' },
};

/**
 * Badge pencapaian dan kredensial digital (sertifikat + status pencatatan Smart Contract).
 */
const BadgesWidget = ({ data, onViewCertificate }) => {
	const navigate = useNavigate();
	const earned = data.badges.filter((b) => b.earned).length;

	const handleViewCert = (c) => {
		if (onViewCertificate) {
			onViewCertificate(c);
		} else if (c?.learningPathSlug || c?.learningPathId) {
			navigate(`/learner/learning-paths/${c.learningPathSlug || c.learningPathId}/certificate`);
		} else {
			navigate('/learner/badges');
		}
	};

	return (
		<section className="ld-card">
			<div className="ld-card-head">
				<div>
					<h2 className="ld-title">Pencapaian</h2>
					<p className="ld-sub">
						{/* {earned} dari {data.badges.length} badge diraih */}
					</p>
				</div>
			</div>

			{/* <div className="ld-badges">
				{data.badges.map((b) => (
					<div key={b.id} className={`ld-badge ${b.earned ? 'is-earned' : ''}`}>
						<span className="ld-badge-icon">
							<Icon name={b.earned ? b.icon : 'lock'} size={20} />
						</span>
						<small>{b.name}</small>
					</div>
				))}
			</div> */}
{/*
			<h3 className="ld-subtitle mb-4">
				<Icon name="award" size={14} /> Sertifikat & kredensial digital
			</h3> */}

			<div className="ld-creds">
				{data.credentials.length === 0 ? (
					<div className="text-muted small py-2">
						Belum ada sertifikat atau kredensial yang diterbitkan.
					</div>
				) : (
					data.credentials.map((c) => {
						const st = CREDENTIAL_STATUS[c.status] || CREDENTIAL_STATUS.pending;
						return (
							<button
								key={c.id}
								type="button"
								className="ld-cred"
								onClick={() => handleViewCert(c)}
							>
								<span className="ld-cred-info">
									<strong>{c.module}</strong>
									<small>
										{c.score !== null && c.score !== undefined
											? `Skor akhir ${c.score}`
											: 'Sertifikat Learning Path'}
									</small>
								</span>
								<span className={`ld-chip is-${st.tone}`}>
									<Icon name={st.icon} size={12} /> {st.label}
								</span>
							</button>
						);
					})
				)}
			</div>
		</section>
	);
};

export default BadgesWidget;
