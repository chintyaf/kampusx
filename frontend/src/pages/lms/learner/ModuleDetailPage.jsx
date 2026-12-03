import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Container, Row, Col, Spinner, Alert } from 'react-bootstrap';

import api from '@/api/axios';
import { useAuth } from '@/context/AuthContext';

import ModuleHeader from '@/pages/lms/learner/modules/detail-module/ModuleHeader';
import ModuleLesson from '@/pages/lms/learner/modules/detail-module/ModuleLesson';

/**
 * ModuleDetailPage
 * Mengambil detail modul dan daftar lesson dari PublicLearningPathController
 * serta progres member jika user sudah login.
 */
const ModuleDetailPage = () => {
	const { slug, moduleId } = useParams();
	const navigate = useNavigate();
	const { isAuthenticated, loading: authLoading } = useAuth();

	const [moduleData, setModuleData] = useState(null);
	const [hasActiveSrlSession, setHasActiveSrlSession] = useState(false);
	const [isLoading, setIsLoading] = useState(true);
	const [error, setError] = useState('');

	const [isBookmarked, setIsBookmarked] = useState(false);
	const [lessonFilter, setLessonFilter] = useState('all');

	/**
	 * Mengambil daftar modul dari learning path,
	 * kemudian memilih modul berdasarkan moduleId.
	 */
	useEffect(() => {
		if (authLoading) return;
		const controller = new AbortController();

		const fetchModuleData = async () => {
			if (!slug || !moduleId) {
				setError('Learning path atau module ID tidak ditemukan.');
				setIsLoading(false);
				return;
			}

			try {
				setIsLoading(true);
				setError('');

				const [contentRes, progressRes, srlRes] = await Promise.allSettled([
					api.get(`/lms/public/learning-paths/${encodeURIComponent(slug)}/content`, {
						signal: controller.signal,
					}),
					isAuthenticated
						? api.get(
								`/lms/member/learning-paths/${encodeURIComponent(slug)}/progress`,
								{ signal: controller.signal },
							)
						: Promise.resolve(null),
					isAuthenticated
						? api.get('/lms/member/srl-sessions/active', {
								signal: controller.signal,
							})
						: Promise.resolve(null),
				]);

				if (controller.signal.aborted) return;

				if (contentRes.status === 'rejected') {
					throw contentRes.reason;
				}

				const pathData = contentRes.value.data?.data;

				if (!pathData) {
					throw new Error('Data learning path tidak ditemukan.');
				}

				// Cari modul berdasarkan ID dari URL
				const selectedModule = pathData.modules?.find(
					(module) => String(module.id) === String(moduleId),
				);

				if (!selectedModule) {
					throw new Error('Modul tidak ditemukan atau belum dipublikasikan.');
				}

				const progressModules =
					progressRes.status === 'fulfilled'
						? progressRes.value?.data?.data?.modules || []
						: [];
				const moduleProgress = progressModules.find(
					(m) => String(m.id) === String(moduleId),
				);
				const lessonCompletionMap = new Map(
					(moduleProgress?.lessons || []).map((l) => [String(l.id), Boolean(l.is_completed)]),
				);

				if (srlRes.status === 'fulfilled') {
					setHasActiveSrlSession(Boolean(srlRes.value?.data?.session));
				}

				// Normalisasi data lesson untuk komponen frontend
				const lessons = (selectedModule.lessons || []).map((lesson, index) => {
					const isDone = lessonCompletionMap.get(String(lesson.id)) ?? false;
					return {
						id: lesson.id,
						rawId: lesson.id,
						title: lesson.title,
						type: lesson.type || 'article',
						order: index + 1,
						xp: lesson.xp || 0,
						status: isDone ? 'completed' : lesson.status || 'not_started',
						isPreview: Boolean(lesson.is_preview),
						durationMinutes: lesson.duration_minutes || 0,
						durationLabel: lesson.duration_minutes
							? `${lesson.duration_minutes} Menit`
							: '-',
					};
				});

				const totalDurationMinutes = lessons.reduce(
					(total, lesson) => total + (lesson.durationMinutes || 0),
					0,
				);
				const totalLessons = selectedModule.total_lessons ?? lessons.length;
				const completedLessons =
					moduleProgress?.completed_lessons ??
					lessons.filter((l) => l.status === 'completed').length;
				const progressPercent =
					moduleProgress?.progress_percent ??
					(totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0);
				const nextUncompleted =
					lessons.find((l) => l.status !== 'completed') || lessons[0] || null;
				const xpReward =
					selectedModule.xp_reward ??
					lessons.reduce((sum, l) => sum + (Number(l.xp) || 0), 0);

				setModuleData({
					id: selectedModule.id,
					rawId: selectedModule.id,

					title: selectedModule.title,
					description: selectedModule.description || '',

					learningPathId: pathData.id,
					learningPathSlug: pathData.slug,
					learningPathTitle: pathData.title,

					orderIndex: selectedModule.order_index,
					difficultyLevel: selectedModule.difficulty_level,
					difficulty: selectedModule.difficulty_level,
					level: selectedModule.difficulty_level || 'Umum',

					learningOutcomes: selectedModule.learning_outcomes || [],
					learning_outcomes: selectedModule.learning_outcomes || [],

					totalLessons,
					lessons,

					currentLessonId: nextUncompleted?.id || null,

					progress: progressPercent,
					progressPercent,
					completionRate: progressPercent,
					completedLessons,
					durationMinutes: totalDurationMinutes,
					duration: totalDurationMinutes > 0 ? `${totalDurationMinutes} Menit` : '-',
					xpReward,
				});
			} catch (err) {
				if (err.code === 'ERR_CANCELED') return;
				console.error('Failed to fetch module:', err);

				setError(
					err.response?.data?.message || err.message || 'Gagal mengambil data modul.',
				);

				setModuleData(null);
			} finally {
				if (!controller.signal.aborted) setIsLoading(false);
			}
		};

		fetchModuleData();
		return () => controller.abort();
	}, [slug, moduleId, isAuthenticated, authLoading]);

	/**
	 * Navigasi ke lesson, quiz, atau forethought (jika belum mulai sesi SRL).
	 */
	const handleNavigateToLesson = (lessonOrId) => {
		if (!moduleData) return;

		// Jika klik CTA utama ("Mulai Belajar") dan belum punya sesi SRL aktif, arahkan ke ForethoughtPage
		if (!lessonOrId && isAuthenticated && !hasActiveSrlSession && moduleData.completedLessons === 0) {
			navigate(`/learner/learning-paths/${slug}/modules/${moduleId}/forethought`);
			return;
		}

		const isQuiz =
			typeof lessonOrId === 'object' && lessonOrId !== null && lessonOrId.type === 'quiz';

		if (isQuiz) {
			navigate(`/learner/learning-paths/${slug}/modules/${moduleId}/quiz`);
			return;
		}

		const resolvedId =
			typeof lessonOrId === 'object' && lessonOrId !== null ? lessonOrId.id : lessonOrId;

		const lessonDestination =
			resolvedId || moduleData.currentLessonId || moduleData.lessons?.[0]?.id;

		if (!lessonDestination) {
			setError('Belum ada lesson yang tersedia pada modul ini.');
			return;
		}

		navigate(
			`/learner/learning-paths/${slug}/modules/${moduleId}/lessons/${lessonDestination}`,
		);
	};

	/**
	 * Filter lesson.
	 */
	const filteredLessons = (moduleData?.lessons || []).filter((lesson) => {
		if (lessonFilter === 'uncompleted') {
			return lesson.status !== 'completed';
		}

		return true;
	});

	if (isLoading) {
		return (
			<Container
				className="d-flex flex-column align-items-center justify-content-center"
				style={{ minHeight: '60vh' }}
			>
				<Spinner animation="border" variant="primary" />
				<p className="text-muted mt-3 mb-0">Memuat materi modul...</p>
			</Container>
		);
	}

	if (error || !moduleData) {
		return (
			<Container className="py-5">
				<Alert variant="danger">{error || 'Data modul tidak tersedia.'}</Alert>
				<button
					type="button"
					className="btn btn-outline-primary"
					onClick={() => navigate(`/learner/learning-paths/${slug}`)}
				>
					Kembali ke Learning Path
				</button>
			</Container>
		);
	}

	return (
		<div
			style={{
				backgroundColor: '#F8FAFC',
				minHeight: '100vh',
				paddingBottom: '5rem',
			}}
		>
			{/* Header Modul */}
			<ModuleHeader
				moduleData={moduleData}
				handleNavigateToLesson={handleNavigateToLesson}
				isBookmarked={isBookmarked}
				setIsBookmarked={setIsBookmarked}
			/>

			{/* Konten Modul */}
			<Container style={{ marginTop: '1.5rem' }}>
				<Row className="g-4">
					<Col lg={12}>
						<ModuleLesson
							moduleData={moduleData}
							filteredLessons={filteredLessons}
							lessonFilter={lessonFilter}
							setLessonFilter={setLessonFilter}
							handleNavigateToLesson={handleNavigateToLesson}
						/>
					</Col>
				</Row>
			</Container>
		</div>
	);
};

export default ModuleDetailPage;
