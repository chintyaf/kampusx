import React, { useState, useCallback } from 'react';
import { Container, Row, Col, Card, Button, Offcanvas } from 'react-bootstrap';
import { Filter } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';

import '@/pages/lms/lms.css';
import 'bootstrap/dist/css/bootstrap.min.css';

import ExploreHeader from './explore-lms/ExploreHeader';
import FilterSidebarContent from './explore-lms/FilterSidebarContent';
import ExploreTopBar from './explore-lms/ExploreTopBar';
import ExploreResults, { ExplorePagination } from './explore-lms/ExploreResults';
import useExplore from './explore-lms/useExplore';
import { getItemPath } from './explore-lms/exploreUtils';

const ExploreMicrolearningPage = () => {
	const navigate = useNavigate();
	const [showMobileFilter, setShowMobileFilter] = useState(false);

	const explore = useExplore();

	const handleNavigateItem = useCallback(
		(item) => {
			const path = getItemPath(item);
			if (path) {
				navigate(path);
			} else {
				toast.error('Tautan materi belum lengkap.');
			}
		},
		[navigate],
	);

	return (
		<div className="explore-page-wrapper">
			<Container>
				<ExploreHeader
					searchQuery={explore.searchQuery}
					setSearchQuery={explore.setSearchQuery}
					activeTab={explore.activeTab}
					setActiveTab={explore.setActiveTab}
					tabCounts={explore.tabCounts}
					activeChips={explore.activeChips}
					setCurrentPage={explore.setCurrentPage}
					setShowMobileFilter={setShowMobileFilter}
					sortedItems={explore.sortedItems}
					sortBy={explore.sortBy}
					setSortBy={explore.setSortBy}
				/>

				<Row className="g-4">
					{/* Desktop filter sidebar */}
					<Col lg={3} className="d-none d-lg-block align-self-start">
						<Card className="border-0 shadow-sm p-4 explore-sidebar-card">
							<FilterSidebarContent {...explore.filterSidebarProps} />
						</Card>
					</Col>

					{/* Catalog */}
					<Col lg={9}>
						<ExploreTopBar
							activeChips={explore.activeChips}
							handleResetFilters={explore.handleResetFilters}
						/>

						<ExploreResults
							items={explore.items}
							paginatedItems={explore.paginatedItems}
							loading={explore.loading}
							fetchError={explore.fetchError}
							bookmarkedIds={explore.bookmarkedIds}
							onRetry={explore.refetch}
							onResetFilters={explore.handleResetFilters}
							onToggleBookmark={explore.toggleBookmark}
							onNavigate={handleNavigateItem}
						/>

						<ExplorePagination
							currentPage={explore.currentPage}
							totalPages={explore.totalPages}
							totalItems={explore.sortedItems.length}
							onPageChange={explore.setCurrentPage}
						/>
					</Col>
				</Row>
			</Container>

			{/* Mobile filter */}
			<Offcanvas
				show={showMobileFilter}
				onHide={() => setShowMobileFilter(false)}
				placement="start"
				style={{ width: '310px' }}
			>
				<Offcanvas.Header closeButton className="border-bottom">
					<Offcanvas.Title className="fw-bold d-flex align-items-center gap-2">
						<Filter size={18} className="text-primary" />
						<span>Filter Microlearning</span>
					</Offcanvas.Title>
				</Offcanvas.Header>

				<Offcanvas.Body className="p-3" style={{ overflowY: 'auto' }}>
					<FilterSidebarContent {...explore.filterSidebarProps} idPrefix="mobile" />

					<div className="mt-4 pt-3 border-top">
						<Button
							variant="primary"
							className="w-100 fw-bold py-2 rounded-3 btn-lms-primary"
							onClick={() => setShowMobileFilter(false)}
						>
							Terapkan Filter ({explore.sortedItems.length})
						</Button>
					</div>
				</Offcanvas.Body>
			</Offcanvas>
		</div>
	);
};

export default ExploreMicrolearningPage;
