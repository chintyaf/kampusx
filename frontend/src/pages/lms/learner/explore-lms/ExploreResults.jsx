import React from 'react';
import { Row, Col, Card, Button, Spinner, Pagination } from 'react-bootstrap';
import { Search } from 'lucide-react';

import LmsCard from '@/components/lms/LmsCard';

const STATE_CARD = 'border-0 shadow-sm text-center p-5 my-3 bg-white explore-sidebar-card';

const StateCard = ({ icon, title, description, actionLabel, onAction }) => (
	<Card className={STATE_CARD}>
		{icon && <div className="explore-empty-icon mb-3">{icon}</div>}

		<h4 className="fw-bold text-dark mb-2">{title}</h4>

		<p className="text-muted mx-auto mb-4" style={{ maxWidth: '440px', fontSize: '0.9rem' }}>
			{description}
		</p>

		<div>
			<Button
				variant="primary"
				className="fw-semibold px-4 py-2 rounded-3 shadow-sm btn-lms-primary"
				onClick={onAction}
			>
				{actionLabel}
			</Button>
		</div>
	</Card>
);

/** Menampilkan salah satu: error, loading, kosong, atau grid katalog. */
const ExploreResults = ({
	items,
	paginatedItems,
	loading,
	fetchError,
	bookmarkedIds,
	onRetry,
	onResetFilters,
	onToggleBookmark,
	onNavigate,
}) => {
	if (fetchError && items.length === 0) {
		return (
			<StateCard
				title="Katalog gagal dimuat"
				description={fetchError}
				actionLabel="Coba Lagi"
				onAction={onRetry}
			/>
		);
	}

	if (loading && items.length === 0) {
		return (
			<Card className={STATE_CARD}>
				<div className="py-5">
					<Spinner animation="border" variant="primary" role="status" />
					<p className="mt-3 text-muted">Memuat katalog materi pembelajaran...</p>
				</div>
			</Card>
		);
	}

	if (paginatedItems.length === 0) {
		return (
			<StateCard
				icon={<Search size={32} />}
				title="Tidak ada materi yang cocok"
				description="Coba sesuaikan kata kunci pencarian Anda atau hapus beberapa filter untuk menemukan konten pembelajaran lainnya."
				actionLabel="Reset Semua Filter"
				onAction={onResetFilters}
			/>
		);
	}

	return (
		<Row className="row-cols-1 row-cols-md-2 row-cols-xl-3 g-3 mb-4">
			{paginatedItems.map((item) => (
				<Col key={item.id} className="d-flex">
					<LmsCard
						item={item}
						isBookmarked={bookmarkedIds.has(item.id)}
						onToggleBookmark={onToggleBookmark}
						onNavigate={onNavigate}
					/>
				</Col>
			))}
		</Row>
	);
};

export const ExplorePagination = ({ currentPage, totalPages, totalItems, onPageChange }) => {
	if (totalPages <= 1) return null;

	return (
		<div className="d-flex align-items-center justify-content-between flex-wrap gap-3 pt-3 border-top border-light-subtle">
			<div className="pagination-info text-muted">
				Halaman <span className="fw-semibold text-dark">{currentPage}</span> dari{' '}
				<span className="fw-semibold text-dark">{totalPages}</span>{' '}
				<span className="text-secondary opacity-75">({totalItems} total materi)</span>
			</div>

			<Pagination className="custom-pagination mb-0">
				<Pagination.Prev
					disabled={currentPage === 1}
					onClick={() => onPageChange(Math.max(1, currentPage - 1))}
				/>

				{Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
					<Pagination.Item
						key={page}
						active={page === currentPage}
						onClick={() => onPageChange(page)}
					>
						{page}
					</Pagination.Item>
				))}

				<Pagination.Next
					disabled={currentPage === totalPages}
					onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
				/>
			</Pagination>
		</div>
	);
};

export default ExploreResults;
