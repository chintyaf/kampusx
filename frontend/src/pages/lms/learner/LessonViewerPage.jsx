import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Button, Alert, Spinner } from 'react-bootstrap';
import { ChevronLeft, ChevronRight, Trophy, CheckCircle2 } from 'lucide-react';

// Layouts & Components
import LessonSidebar from '@/pages/lms/learner/lesson/LessonSidebar';
import LessonMaterial from './lesson/LessonMaterial';
import LessonQuiz from './lesson/LessonQuiz';
import { showLessonCompleteToast } from '@/components/lms/LessonCompleteToast';

// API
import { getModuleLessons, getLessonDetail, completeLesson } from './lesson/lessonViewerService';

// Styles
import '@/pages/lms/lessonViewer.css';

import useSRLMaterialTracker from '@/hooks/useSRLMaterialTracker';

// ------------------------------------------------
// Konstanta & helper
// ------------------------------------------------
const MIN_READ_SECONDS = 15; // batas bawah waktu baca
const MAX_READ_SECONDS = 10; // batas atas waktu baca
const READ_RATIO = 0.5; // % dari durasi lesson yang wajib dibaca

const QUIZ_TYPES = ['quiz', 'assessment'];

// Waktu baca minimum berdasarkan durasi lesson (menit)
const getRequiredReadSeconds = (durationMinutes) => {
	const target = Math.round((Number(durationMinutes) || 0) * 60 * READ_RATIO);
	return Math.min(Math.max(target, MIN_READ_SECONDS), MAX_READ_SECONDS);
};

const formatSeconds = (total) => {
	const m = Math.floor(total / 60);
	const s = String(total % 60).padStart(2, '0');
	return `${m}:${s}`;
};

// Ubah response API ke bentuk yang dipakai komponen (snake_case + alias camelCase)
const normalizeLesson = (lesson, moduleId) => ({
	...lesson,
	moduleId,
	durationMinutes: lesson.duration_minutes,
	videoUrl: lesson.video_url,
});

const getErrorMessage = (err) => {
	const status = err?.response?.status;
	if (status === 403) return 'Kamu belum terdaftar pada learning path ini.';
	if (status === 404) return 'Materi tidak ditemukan.';
	return err?.response?.data?.message || 'Terjadi kesalahan saat memuat materi.';
};

// ------------------------------------------------
// Hook: timer baca (otomatis reset per resetKey, pause saat tab tidak aktif)
// ------------------------------------------------
const useReadingTimer = (resetKey, requiredSeconds, enabled) => {
	const [state, setState] = useState({ key: resetKey, seconds: 0 });

	useEffect(() => {
		if (!enabled) return;

		const id = setInterval(() => {
			if (document.visibilityState !== 'visible') return;
			setState((prev) =>
				prev.key === resetKey
					? { key: resetKey, seconds: prev.seconds + 1 }
					: { key: resetKey, seconds: 1 },
			);
		}, 1000);

		return () => clearInterval(id);
	}, [resetKey, enabled]);

	// Kalau key berubah, anggap 0 tanpa menunggu effect (hindari flash nilai lama)
	const elapsed = state.key === resetKey ? state.seconds : 0;

	return {
		elapsed,
		remaining: Math.max(requiredSeconds - elapsed, 0),
	};
};

const LessonViewerPage = () => {
	const { slug, moduleId, lessonId } = useParams();
	const navigate = useNavigate();

	useSRLMaterialTracker('lesson', lessonId ? Number(lessonId) : null);

	const mainContentRef = useRef(null);
	const sentinelRef = useRef(null);

	// Data modul & daftar lesson (sidebar)
	const [moduleInfo, setModuleInfo] = useState(null);
	const [lessons, setLessons] = useState([]);
	const [completedLessonIds, setCompletedLessonIds] = useState(() => new Set());
	const [quizInfo, setQuizInfo] = useState(null);
	const [isLoadingList, setIsLoadingList] = useState(true);

	// Detail lesson aktif
	const [lessonDetail, setLessonDetail] = useState(null);
	const [isLoadingLesson, setIsLoadingLesson] = useState(false);

	const [error, setError] = useState(null);
	const [actionError, setActionError] = useState(null);
	const [isCompleting, setIsCompleting] = useState(false);

	// Lesson mana yang sudah di-scroll sampai bawah (disimpan per lessonId, jadi tidak perlu reset manual)
	const [scrolledLessonId, setScrolledLessonId] = useState(null);

	const baseModuleUrl = `/learner/learning-paths/${slug}/modules/${moduleId}`;
	const quizUrl = `${baseModuleUrl}/quiz`;

	// ------------------------------------------------
	// Fetch daftar lesson (sekali per modul)
	// ------------------------------------------------
	useEffect(() => {
		const controller = new AbortController();

		const load = async () => {
			setIsLoadingList(true);
			setError(null);
			try {
				const data = await getModuleLessons(moduleId, { signal: controller.signal });

				setModuleInfo(data.module);
				setLessons(data.lessons.map((l) => normalizeLesson(l, data.module.id)));
				setCompletedLessonIds(new Set(data.completed_lesson_ids));
				setQuizInfo(data.quiz);
			} catch (err) {
				if (err.code === 'ERR_CANCELED') return;
				setError(getErrorMessage(err));
			} finally {
				if (!controller.signal.aborted) setIsLoadingList(false);
			}
		};

		load();
		return () => controller.abort();
	}, [moduleId]);

	// Index lesson aktif diturunkan dari URL, tidak perlu state terpisah
	const currentIndex = useMemo(
		() => lessons.findIndex((l) => String(l.id) === String(lessonId)),
		[lessons, lessonId],
	);

	// URL tanpa lessonId / id tidak valid → arahkan ke lesson pertama yang belum selesai
	useEffect(() => {
		if (isLoadingList || lessons.length === 0 || currentIndex !== -1) return;

		const target = lessons.find((l) => !completedLessonIds.has(l.id)) || lessons[0];
		navigate(`${baseModuleUrl}/lessons/${target.id}`, { replace: true });
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [isLoadingList, lessons, currentIndex, baseModuleUrl, navigate]);

	// ------------------------------------------------
	// Fetch konten lesson aktif (setiap lessonId berubah)
	// ------------------------------------------------
	useEffect(() => {
		if (!lessonId || isLoadingList || currentIndex === -1) return;

		const controller = new AbortController();

		const load = async () => {
			setIsLoadingLesson(true);
			setActionError(null);
			try {
				const data = await getLessonDetail(moduleId, lessonId, {
					signal: controller.signal,
				});
				setLessonDetail(normalizeLesson(data, moduleInfo?.id ?? moduleId));
			} catch (err) {
				if (err.code === 'ERR_CANCELED') return;
				setError(getErrorMessage(err));
			} finally {
				if (!controller.signal.aborted) setIsLoadingLesson(false);
			}
		};

		load();
		return () => controller.abort();
	}, [moduleId, lessonId, isLoadingList, currentIndex, moduleInfo?.id]);

	// Scroll ke atas saat materi berpindah
	useEffect(() => {
		mainContentRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
	}, [lessonId]);

	// ------------------------------------------------
	// Derived state
	// ------------------------------------------------
	// Gabungkan item sidebar + detail (hanya jika detail milik lesson aktif)
	const isDetailReady = !!lessonDetail && String(lessonDetail.id) === String(lessonId);

	const currentLesson = useMemo(() => {
		const base = lessons[currentIndex] || {};
		return { ...base, ...(isDetailReady ? lessonDetail : {}) };
	}, [lessons, currentIndex, lessonDetail, isDetailReady]);

	const isQuiz = QUIZ_TYPES.includes(currentLesson?.type?.toLowerCase());
	const isFirstLesson = currentIndex <= 0;
	const isLastLesson = currentIndex === lessons.length - 1;
	const isAlreadyCompleted = !!currentLesson?.id && completedLessonIds.has(currentLesson.id);

	// ------------------------------------------------
	// Syarat "selesai membaca": timer habis + scroll sampai bawah
	// ------------------------------------------------
	const requiredSeconds = getRequiredReadSeconds(currentLesson?.durationMinutes);

	const { elapsed, remaining } = useReadingTimer(
		lessonId,
		requiredSeconds,
		isDetailReady && !isQuiz && !isAlreadyCompleted,
	);

	const hasScrolledToEnd = scrolledLessonId === lessonId;
	const isReadingDone = isDetailReady && hasScrolledToEnd && remaining === 0;
	const canComplete = isReadingDone && !isAlreadyCompleted && !isCompleting;
	const canProceed = isReadingDone || isAlreadyCompleted || isQuiz;

	// Hint di bawah tombol selesaikan
	const completeHint = useMemo(() => {
		if (isReadingDone) return '';
		if (remaining > 0 && !hasScrolledToEnd)
			return 'Baca materi sampai bawah dan tunggu timer selesai.';
		if (remaining > 0) return 'Tunggu timer selesai untuk menyelesaikan lesson.';
		return 'Scroll materi sampai bawah terlebih dahulu.';
	}, [isReadingDone, remaining, hasScrolledToEnd]);

	// Kuis hanya bisa dimulai jika semua lesson di modul sudah selesai
	const allLessonsCompleted =
		lessons.length > 0 && lessons.every((l) => completedLessonIds.has(l.id));
	const isLastRemainingLesson =
		lessons.length > 0 &&
		!isAlreadyCompleted &&
		lessons.every(
			(l) => String(l.id) === String(currentLesson?.id) || completedLessonIds.has(l.id),
		);
	const showQuizAction = isLastRemainingLesson || (isLastLesson && allLessonsCompleted);
	const isQuizBlockedAtLastLesson = isLastLesson && isAlreadyCompleted && !allLessonsCompleted;

	// ------------------------------------------------
	// IntersectionObserver: deteksi scroll sampai bawah konten
	// ------------------------------------------------
	useEffect(() => {
		const sentinel = sentinelRef.current;
		const scrollRoot = mainContentRef.current;
		if (!sentinel || !scrollRoot || isQuiz || isAlreadyCompleted) return;

		const observer = new IntersectionObserver(
			([entry]) => {
				if (entry.isIntersecting) {
					setScrolledLessonId(lessonId);
					observer.disconnect();
				}
			},
			{ root: scrollRoot, threshold: 0.1 },
		);

		observer.observe(sentinel);
		return () => observer.disconnect();
	}, [lessonId, isLoadingLesson, isQuiz, isAlreadyCompleted]);

	// ------------------------------------------------
	// Navigasi (hanya pindah halaman, TIDAK menandai selesai)
	// ------------------------------------------------
	const goToLesson = useCallback(
		(targetId) => navigate(`${baseModuleUrl}/lessons/${targetId}`),
		[baseModuleUrl, navigate],
	);

	const handlePrevious = () => {
		if (!isFirstLesson) goToLesson(lessons[currentIndex - 1].id);
	};

	// ------------------------------------------------
	// Selesaikan lesson (simpan ke backend, lalu toast)
	// ------------------------------------------------
	const handleLessonComplete = useCallback(
		async (metadata = {}) => {
			if (!currentLesson?.id || isCompleting) return null;

			// Guard: lesson materi tidak boleh diselesaikan sebelum syarat baca terpenuhi
			// (juga berlaku kalau LessonMaterial memanggil onCompleteLesson sendiri)
			if (!isQuiz && !isReadingDone) return null;

			setIsCompleting(true);
			setActionError(null);

			try {
				const result = await completeLesson(
					moduleId,
					currentLesson.id,
					metadata.durationSeconds || 0,
				);

				const updatedCompletedSet = new Set(result.completed_lesson_ids);
				setCompletedLessonIds(updatedCompletedSet);

				const isAllDone =
					lessons.length > 0 && lessons.every((l) => updatedCompletedSet.has(l.id));
				const nextTargetId =
					result.next_lesson_id ||
					lessons.find((l) => !updatedCompletedSet.has(l.id))?.id ||
					null;

				showLessonCompleteToast({
					lesson: currentLesson,
					durationSeconds: result.duration_seconds,
					xpEarned: result.xp_earned,
					progress: result.progress,
					isLast: isAllDone,
					onNext: !isAllDone && nextTargetId ? () => goToLesson(nextTargetId) : null,
					onGoToQuiz: isAllDone ? () => navigate(quizUrl) : null,
				});

				if (isAllDone) {
					// Beri jeda agar learner bisa menikmati feedback reward
					redirectTimerRef.current = setTimeout(() => navigate(quizUrl), 1600);
				} else if (nextTargetId) {
					goToLesson(nextTargetId);
				}
			} catch (err) {
				setActionError(
					err?.response?.data?.message || 'Gagal menyimpan progres. Coba lagi.',
				);
				return null;
			} finally {
				setIsCompleting(false);
			}
		},
		[
			currentLesson,
			isCompleting,
			isQuiz,
			isReadingDone,
			moduleId, lessons,
			goToLesson,
			navigate,
			quizUrl,
		],
	);

	const handleCompleteClick = useCallback(async () => {
		await handleLessonComplete({ durationSeconds: elapsed });
	}, [handleLessonComplete, elapsed]);

	const handleNextClick = useCallback(async () => {
		// Sudah pernah complete → cukup navigasi (hindari toast & request ganda)
		if (isAlreadyCompleted) {
			if (isLastLesson) {
				if (allLessonsCompleted) navigate(quizUrl);
				return;
			}
			if (currentIndex !== -1 && lessons[currentIndex + 1]) {
				goToLesson(lessons[currentIndex + 1].id);
			}
			return;
		}

		// handleLessonComplete sudah mengurus navigasi ke next lesson / kuis
		await handleLessonComplete({ durationSeconds: elapsed });
	}, [
		isAlreadyCompleted,
		isLastLesson,
		allLessonsCompleted,
		currentIndex,
		lessons,
		goToLesson,
		navigate,
		quizUrl,
		handleLessonComplete,
		elapsed,
	]);

	// ------------------------------------------------
	// Render
	// ------------------------------------------------
	if (isLoadingList) {
		return (
			<div className="d-flex flex-grow-1 align-items-center justify-content-center">
				<Spinner animation="border" variant="primary" />
			</div>
		);
	}

	if (error) {
		return (
			<div className="d-flex flex-grow-1 align-items-center justify-content-center p-4">
				<div className="text-center" style={{ maxWidth: 420 }}>
					<Alert variant="danger">{error}</Alert>
					<Button variant="outline-secondary" onClick={() => navigate(-1)}>
						Kembali
					</Button>
				</div>
			</div>
		);
	}

	// Tentukan label & aksi tombol kanan berdasarkan status baca & kelengkapan semua lesson
	const isNextDisabled = !canProceed || isCompleting || isQuizBlockedAtLastLesson;
	const nextButtonLabel =
		showQuizAction || isQuizBlockedAtLastLesson ? 'Mulai Kuis' : 'Selanjutnya';
	const nextButtonIcon =
		showQuizAction || isQuizBlockedAtLastLesson ? (
			<Trophy size={18} />
		) : (
			<ChevronRight size={18} />
		);
	const nextButtonAction = handleNextClick;
	const nextButtonBg =
		!canProceed || isQuizBlockedAtLastLesson
			? 'var(--neutral-border)'
			: showQuizAction
				? 'var(--success, #198754)'
				: 'var(--primary)';

	return (
		<div
			className="d-flex flex-grow-1 position-relative w-100 overflow-hidden"
			style={{ minHeight: 0 }}
		>
			{/* SIDEBAR */}
			<aside
				className="d-none d-lg-flex flex-column flex-shrink-0 border-end lesson-sidebar-scroll"
				style={{
					width: '300px',
					fontFamily: 'var(--font)',
					backgroundColor: 'var(--card)',
					borderColor: 'var(--neutral-border)',
				}}
			>
				<LessonSidebar
					data={lessons}
					module={moduleInfo}
					quiz={quizInfo}
					currentLessonId={currentLesson?.id}
					completedLessonIds={completedLessonIds}
					onSelectLesson={goToLesson}
				/>
			</aside>

			{/* MAIN CONTENT */}
			<main ref={mainContentRef} className="flex-grow-1 overflow-y-auto p-4">
				<div className="container p-0" style={{ maxWidth: '960px' }}>
					{actionError && (
						<Alert variant="danger" dismissible onClose={() => setActionError(null)}>
							{actionError}
						</Alert>
					)}

					<div className="mb-4">
						{isLoadingLesson && !currentLesson?.content ? (
							<div className="d-flex justify-content-center py-5">
								<Spinner animation="border" variant="primary" />
							</div>
						) : isQuiz ? (
							<LessonQuiz item={currentLesson} onNext={handleLessonComplete} />
						) : (
							<>
								<LessonMaterial
									// key memaksa timer "Waktu Belajar" reset tiap lesson berganti
									key={currentLesson?.id}
									item={currentLesson}
									onCompleteLesson={handleLessonComplete}
								/>

								{isAlreadyCompleted ? (
									<span className="d-flex align-items-center gap-1 text-success fw-medium px-2">
										<CheckCircle2 size={18} />
										Selesai
									</span>
								) : (
									<div className="d-flex flex-column align-items-start gap-1">
										<Button
											variant="success"
											onClick={handleCompleteClick}
											disabled={!canComplete}
											title={completeHint}
											className="d-flex align-items-center gap-2 px-3 py-2 fw-medium"
										>
											{isCompleting ? (
												<Spinner size="sm" animation="border" />
											) : (
												<CheckCircle2 size={18} />
											)}
											Selesaikan Lesson
											{remaining > 0 && (
												<span className="opacity-75">
													({formatSeconds(remaining)})
												</span>
											)}
										</Button>
										{completeHint && (
											<small className="text-muted">{completeHint}</small>
										)}
									</div>
								)}

								{/* Sentinel: elemen tak terlihat di bawah konten untuk deteksi scroll */}
								<div
									ref={sentinelRef}
									aria-hidden="true"
									style={{ height: 1, width: '100%' }}
								/>
							</>
						)}
					</div>

					{/* NAVIGASI */}
					<div className="d-flex justify-content-between align-items-center mb-4">
						<Button
							variant="outline-secondary"
							onClick={handlePrevious}
							disabled={isFirstLesson}
							className="d-flex align-items-center gap-2 px-3 py-2 fw-medium"
						>
							<ChevronLeft size={18} />
							Sebelumnya
						</Button>

						<Button
							onClick={nextButtonAction}
							disabled={isNextDisabled}
							title={
								isQuizBlockedAtLastLesson
									? 'Selesaikan semua materi terlebih dahulu untuk memulai kuis'
									: undefined
							}
							className="d-flex align-items-center gap-2 px-3 py-2 fw-medium border-0"
							style={{
								backgroundColor: nextButtonBg,
								opacity: isNextDisabled ? 0.6 : 1,
								cursor: isNextDisabled ? 'not-allowed' : 'pointer',
								color: '#fff',
							}}
						>
							{nextButtonLabel}
							{nextButtonIcon}
						</Button>
					</div>
				</div>
			</main>
		</div>
	);
};

export default LessonViewerPage;
