import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Row, Col } from 'react-bootstrap';
import Icon from './Icon';
import LmsCard from '@/components/lms/LmsCard';

const RecommendedModules = ({ modules = [], onOpen, onExploreAll }) => {
	const navigate = useNavigate();

	return (
		<section>
			<div className="ld-section-head">
				<div>
					<h2 className="ld-title">Rekomendasi untuk Kamu</h2>
					<p className="ld-sub">
						Disusun dari kecocokan konten, pola belajar member lain, dan tingkat
						kesiapanmu
					</p>
				</div>
				<button
					type="button"
					className="ld-link"
					onClick={() =>
						onExploreAll ? onExploreAll() : navigate('/explore-microlearning')
					}
				>
					Jelajahi semua <Icon name="arrow-right" size={14} />
				</button>
			</div>

			{modules.length === 0 ? (
				<p className="ld-empty">Belum ada rekomendasi untuk saat ini.</p>
			) : (
				<div
					className="no-scrollbar"
					style={{
						display: 'flex',
						flexWrap: 'nowrap',
						gap: '1rem',
						overflowX: 'auto',
						overflowY: 'hidden',
						paddingTop: '12px',
						paddingBottom: '20px',
						width: '100%',
					}}
				>
					{modules.map((m) => (
						<div
							key={m.id}
							style={{
								flex: '0 0 280px',
								minWidth: '280px',
								maxWidth: '280px',
							}}
						>
							<LmsCard item={m} onNavigate={onOpen} />
						</div>
					))}
				</div>
			)}
		</section>
	);
};

export default RecommendedModules;
