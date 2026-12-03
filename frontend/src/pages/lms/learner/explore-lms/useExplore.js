import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import toast from 'react-hot-toast';
import api from '@/api/axios';
import { ITEMS_PER_PAGE, matchesSearch, filterItems, sortItems, countByType } from './exploreUtils';

/**
 * Satu hook untuk seluruh logika halaman Explore:
 * katalog (API) + bookmark + filter + hasil (sort & pagination).
 */
export default function useExplore() {
	const isMountedRef = useRef(true);

	// ---------- Catalog ----------
	const [items, setItems] = useState([]);
	const [apiFilters, setApiFilters] = useState(null);
	const [loading, setLoading] = useState(true);
	const [fetchError, setFetchError] = useState(null);

	const fetchCatalog = useCallback(async () => {
		setLoading(true);
		setFetchError(null);

		try {
			const response = await api.get('/lms/explore');
			if (!isMountedRef.current) return;

			if (response?.data?.success) {
				if (Array.isArray(response.data.data)) setItems(response.data.data);
				if (response.data.filters) setApiFilters(response.data.filters);
			} else {
				setFetchError('Katalog tidak dapat dimuat. Silakan coba lagi.');
			}
		} catch (error) {
			console.error('Gagal memuat katalog explore dari API:', error);
			if (isMountedRef.current) {
				setFetchError('Gagal memuat katalog. Periksa koneksi lalu coba lagi.');
			}
		} finally {
			if (isMountedRef.current) setLoading(false);
		}
	}, []);

	useEffect(() => {
		isMountedRef.current = true;
		fetchCatalog();
		return () => {
			isMountedRef.current = false;
		};
	}, [fetchCatalog]);

	// ---------- Bookmarks (optimistic update + rollback) ----------
	const [bookmarkedIds, setBookmarkedIds] = useState(() => new Set());
	const bookmarkedIdsRef = useRef(bookmarkedIds);
	const pendingBookmarksRef = useRef(new Set());

	useEffect(() => {
		bookmarkedIdsRef.current = bookmarkedIds;
	}, [bookmarkedIds]);

	// Sinkron status bookmark dari backend setiap katalog dimuat
	useEffect(() => {
		setBookmarkedIds(new Set(items.filter((i) => i.isBookmarked).map((i) => i.id)));
	}, [items]);

	const setBookmark = (id, value) =>
		setBookmarkedIds((prev) => {
			const next = new Set(prev);
			if (value) next.add(id);
			else next.delete(id);
			return next;
		});

	const toggleBookmark = useCallback(
		async (e, id) => {
			e?.stopPropagation?.();
			if (pendingBookmarksRef.current.has(id)) return;

			const item = items.find((i) => i.id === id);
			if (!item) return;

			const targetId = item.rawId || id;
			const wasBookmarked = bookmarkedIdsRef.current.has(id);

			pendingBookmarksRef.current.add(id);
			setBookmark(id, !wasBookmarked);

			try {
				if (wasBookmarked) {
					await api.delete(`/lms/bookmarks/${item.type}/${targetId}`);
				} else {
					await api.post('/lms/bookmarks', { type: item.type, id: targetId });
				}
			} catch (error) {
				console.error('Gagal memperbarui bookmark:', error);
				if (isMountedRef.current) setBookmark(id, wasBookmarked);
				const status = error?.response?.status;
				toast.error(
					status === 401
						? 'Silakan login terlebih dahulu untuk menyimpan bookmark.'
						: error?.response?.data?.message || 'Gagal memperbarui bookmark. Silakan coba lagi.',
				);
			} finally {
				pendingBookmarksRef.current.delete(id);
			}
		},
		[items],
	);

	// ---------- Search, tab, sort, filters ----------
	const [currentPage, setCurrentPage] = useState(1);
	const [searchQuery, setSearchQuery] = useState('');
	const [activeTab, setActiveTab] = useState('all');
	const [sortBy, setSortBy] = useState('relevance');

	const [selectedTopics, setSelectedTopics] = useState([]);
	const [selectedLevels, setSelectedLevels] = useState([]);
	const [selectedDurations, setSelectedDurations] = useState([]);
	const [selectedMedia, setSelectedMedia] = useState([]);
	const [aiRecommendedOnly, setAiRecommendedOnly] = useState(false);
	const [weeklyGoalOnly, setWeeklyGoalOnly] = useState(false);

	const toggleArrayItem = useCallback((setter, item) => {
		setter((prev) => (prev.includes(item) ? prev.filter((i) => i !== item) : [...prev, item]));
		setCurrentPage(1);
	}, []);

	const handleResetFilters = useCallback(() => {
		setSearchQuery('');
		setActiveTab('all');
		setSelectedTopics([]);
		setSelectedLevels([]);
		setSelectedDurations([]);
		setSelectedMedia([]);
		setAiRecommendedOnly(false);
		setWeeklyGoalOnly(false);
		setSortBy('relevance');
		setCurrentPage(1);
	}, []);

	const activeChips = useMemo(() => {
		const chips = [];
		const addChips = (list, prefix, setter) =>
			list.forEach((item) =>
				chips.push({
					key: `${prefix}-${item}`,
					label: item,
					onRemove: () => toggleArrayItem(setter, item),
				}),
			);

		addChips(selectedTopics, 'topic', setSelectedTopics);
		addChips(selectedLevels, 'level', setSelectedLevels);
		addChips(selectedDurations, 'dur', setSelectedDurations);
		addChips(selectedMedia, 'med', setSelectedMedia);

		if (aiRecommendedOnly) {
			chips.push({
				key: 'ai-rec',
				label: 'Rekomendasi AI',
				onRemove: () => setAiRecommendedOnly(false),
			});
		}
		if (weeklyGoalOnly) {
			chips.push({
				key: 'weekly-goal',
				label: 'Target Mingguan',
				onRemove: () => setWeeklyGoalOnly(false),
			});
		}
		return chips;
	}, [
		selectedTopics,
		selectedLevels,
		selectedDurations,
		selectedMedia,
		aiRecommendedOnly,
		weeklyGoalOnly,
		toggleArrayItem,
	]);

	// ---------- Results: count, filter, sort, paginate ----------
	const query = searchQuery.trim().toLowerCase();

	const tabCounts = useMemo(
		() => countByType(items.filter((item) => matchesSearch(item, query))),
		[items, query],
	);

	const sortedItems = useMemo(() => {
		const filters = {
			topics: selectedTopics,
			levels: selectedLevels,
			durations: selectedDurations,
			media: selectedMedia,
			aiRecommendedOnly,
			weeklyGoalOnly,
		};
		return sortItems(filterItems(items, { query, activeTab, filters }), sortBy);
	}, [
		items,
		query,
		activeTab,
		selectedTopics,
		selectedLevels,
		selectedDurations,
		selectedMedia,
		aiRecommendedOnly,
		weeklyGoalOnly,
		sortBy,
	]);

	const totalPages = Math.ceil(sortedItems.length / ITEMS_PER_PAGE) || 1;

	useEffect(() => {
		if (currentPage > totalPages) setCurrentPage(totalPages);
	}, [currentPage, totalPages]);

	useEffect(() => {
		window.scrollTo({ top: 0, behavior: 'smooth' });
	}, [currentPage]);

	const paginatedItems = useMemo(() => {
		const start = (currentPage - 1) * ITEMS_PER_PAGE;
		return sortedItems.slice(start, start + ITEMS_PER_PAGE);
	}, [sortedItems, currentPage]);

	// Props siap pakai untuk <FilterSidebarContent />
	const filterSidebarProps = useMemo(
		() => ({
			activeChips,
			selectedTopics,
			selectedLevels,
			selectedDurations,
			selectedMedia,
			aiRecommendedOnly,
			weeklyGoalOnly,
			setSelectedTopics,
			setSelectedLevels,
			setSelectedDurations,
			setSelectedMedia,
			setAiRecommendedOnly,
			setWeeklyGoalOnly,
			setCurrentPage,
			handleResetFilters,
			toggleArrayItem,
			topicOptions: apiFilters?.topics || [],
			levelOptions: apiFilters?.levels || [],
			durationOptions: apiFilters?.durations || [],
			mediaOptions: apiFilters?.media || [],
		}),
		[
			activeChips,
			selectedTopics,
			selectedLevels,
			selectedDurations,
			selectedMedia,
			aiRecommendedOnly,
			weeklyGoalOnly,
			handleResetFilters,
			toggleArrayItem,
			apiFilters,
		],
	);

	return {
		// catalog
		items,
		loading,
		fetchError,
		refetch: fetchCatalog,
		// bookmarks
		bookmarkedIds,
		toggleBookmark,
		// search / tab / sort
		searchQuery,
		setSearchQuery,
		activeTab,
		setActiveTab,
		sortBy,
		setSortBy,
		// filters
		activeChips,
		filterSidebarProps,
		handleResetFilters,
		// results
		tabCounts,
		sortedItems,
		paginatedItems,
		totalPages,
		currentPage,
		setCurrentPage,
	};
}
