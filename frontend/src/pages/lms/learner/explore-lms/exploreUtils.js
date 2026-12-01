export const ITEMS_PER_PAGE = 9;

// ---------- Search / filter / sort ----------

const has = (value, query) => typeof value === 'string' && value.toLowerCase().includes(query);

export const matchesSearch = (item, query, { includeTags = false } = {}) => {
	if (!query) return true;
	if (has(item.title, query) || has(item.description, query) || has(item.category, query)) {
		return true;
	}
	return includeTags && Array.isArray(item.tags) && item.tags.some((t) => has(t, query));
};

// Filter multi-select: kosong = lolos semua
const passes = (selected, value) => selected.length === 0 || selected.includes(value);

export const filterItems = (items, { query, activeTab, filters }) =>
	items.filter((item) => {
		if (activeTab !== 'all' && item.type !== activeTab) return false;
		if (!matchesSearch(item, query, { includeTags: true })) return false;
		if (!passes(filters.topics, item.category)) return false;
		if (!passes(filters.levels, item.level)) return false;
		if (!passes(filters.durations, item.durationRange)) return false;
		if (!passes(filters.media, item.mediaType)) return false;
		if (filters.aiRecommendedOnly && !item.aiRecommended) return false;
		if (filters.weeklyGoalOnly && !item.supportsWeeklyGoal) return false;
		return true;
	});

export const sortItems = (items, sortBy) => {
	const list = [...items];

	switch (sortBy) {
		case 'newest':
			return list.sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0));
		case 'popular':
			return list.sort((a, b) => (b.enrolledCount || 0) - (a.enrolledCount || 0));
		case 'rating':
			return list.sort((a, b) => (b.rating || 0) - (a.rating || 0));
		case 'duration_asc':
			return list.sort((a, b) => (a.durationMinutes || 0) - (b.durationMinutes || 0));
		case 'relevance':
		default:
			return list.sort((a, b) => {
				if (a.aiRecommended !== b.aiRecommended) return a.aiRecommended ? -1 : 1;
				return (b.rating || 0) - (a.rating || 0);
			});
	}
};

export const countByType = (items) => ({
	all: items.length,
	learning_path: items.filter((i) => i.type === 'learning_path').length,
	module: items.filter((i) => i.type === 'module').length,
	lesson: items.filter((i) => i.type === 'lesson').length,
});

// ---------- Navigation ----------

/** Path tujuan item; null jika data parent tidak lengkap. */
export const getItemPath = (item) => {
	const targetId = item.rawId || item.id;
	const enc = encodeURIComponent;

	switch (item.type) {
		case 'learning_path':
			return `/learner/learning-paths/${enc(item.slug || targetId)}`;

		case 'module':
			if (!item.learningPathSlug) {
				console.error('Learning Path slug tidak tersedia:', item);
				return null;
			}
			return `/learner/learning-paths/${enc(item.learningPathSlug)}/modules/${enc(
				item.moduleId || targetId,
			)}`;

		case 'lesson':
			if (!item.learningPathSlug || !item.moduleId) {
				console.error('Parent Lesson tidak ditemukan:', item);
				return null;
			}
			return `/learner/learning-paths/${enc(item.learningPathSlug)}/modules/${enc(
				item.moduleId,
			)}/lessons/${enc(targetId)}`;

		default:
			return '/learner/explore';
	}
};
