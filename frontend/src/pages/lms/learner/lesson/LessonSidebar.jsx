import React from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Play, Lock } from 'lucide-react';
import LessonSidebarItem from './LessonSidebarItem';
import QuizSidebarItem from './QuizSidebarItem';

const LessonSidebar = ({
	data = [],
	module = null,
	currentLessonId,
	completedLessonIds: externalCompleted,
	onSelectLesson,
}) => {
	const { slug, moduleId, lessonId } = useParams();
	const navigate = useNavigate();

	const learningPathUrl = slug ? `/learner/learning-paths/${slug}` : '/learning';
	const moduleBaseUrl =
		slug && moduleId ? `/learner/learning-paths/${slug}/modules/${moduleId}` : '/learning';

	const activeLessonId = currentLessonId || lessonId;
	// Cari lesson yang sedang aktif
	const activeLessonIndex = data.findIndex((l) => String(l.id) === String(activeLessonId));
	const currentLessonIndex = activeLessonIndex !== -1 ? activeLessonIndex : 0;
	const currentLesson = data[currentLessonIndex] || data[0];

	const completedSet = externalCompleted || new Set();

	// Navigasi ke lesson yang dipilih
	const handleSelectLesson = (id) => {
		if (onSelectLesson) {
			onSelectLesson(id);
		} else if (slug && moduleId) {
			navigate(`${moduleBaseUrl}/lessons/${id}`);
		}
	};

	// Hitung persentase progress secara aman
	const totalLessons = data.length;
	const completedCount = data.filter((item) => completedSet.has(item.id)).length;
	const progressPercent = totalLessons > 0 ? (completedCount / totalLessons) * 100 : 0;
	const allLessonsCompleted = totalLessons > 0 && completedCount === totalLessons;

	return (
		<div className="d-flex flex-column h-100" style={{ backgroundColor: 'var(--card)' }}>
			{/* --- Sidebar Header --- */}
			<div className="p-3 border-bottom flex-shrink-0">

				<div className="d-flex align-items-center justify-content-between mb-2">
					<Link
						to={learningPathUrl}
						className="text-decoration-none d-inline-flex align-items-center gap-1"
						style={{
							fontSize: 'var(--font-xs)',
							color: 'var(--text-muted)',
						}}
					>
						<ChevronLeft size={14} style={{ color: 'var(--text-muted)' }} />
						<span>Learning Path</span>
					</Link>
				</div>

				<h6
					className="fw-bold mb-2 mt-2"
					style={{ color: 'var(--text)', fontSize: '14px' }}
				>
					{module?.title || 'Daftar Materi Modul'}
				</h6>

				{/* Mini progress tracker */}
				<div className="d-flex align-items-center justify-content-between mb-1 small">
					<span className="fw-bold" style={{ fontSize: '10px', color: 'var(--text)' }}>
						{completedCount} / {totalLessons} Selesai
					</span>

					<span style={{ fontSize: 'var(--font-xs)', color: 'var(--text-muted)' }}>
						{Math.round(progressPercent)}%
					</span>
				</div>

				<div
					className="progress rounded-pill"
					style={{
						height: '5px',
						backgroundColor: 'var(--color-bg-2)',
					}}
				>
					<div
						className="progress-bar rounded-pill"
						style={{
							width: `${progressPercent}%`,
							backgroundColor: 'var(--primary)',
							transition: 'width 0.3s ease',
						}}
					/>
				</div>
			</div>

			{/* --- Lesson Units List --- */}
			<div className="flex-grow-1 overflow-auto">
				{data.map((item) => {
					const isQuiz = item.type === 'quiz' || item.type === 'assessment';

					if (isQuiz) {
						return (
							<QuizSidebarItem
								key={item.id}
								item={item}
								isSelected={item.id === currentLesson?.id}
								isDone={completedSet.has(item.id)}
								isPassed={item.score >= (item.passingScore || 70)}
								score={item.score}
								onSelect={() => handleSelectLesson(item.id)}
							/>
						);
					}

					return (
						<LessonSidebarItem
							key={item.id}
							item={item}
							isSelected={item.id === currentLesson?.id}
							isDone={completedSet.has(item.id)}
							onSelect={() => handleSelectLesson(item.id)}
						/>
					);
				})}

				{/* Quiz Navigation */}
				<div
					style={{
						backgroundColor: '#f8fafc',
						borderBottom: '1px solid var(--neutral-border, #e2e8f0)',
					}}
				>
					<div className="lesson-quiz-label">Evaluasi</div>

					{allLessonsCompleted ? (
						<Link
							to={`${moduleBaseUrl}/quiz`}
							className="lesson-quiz-link d-flex align-items-center gap-3 px-3 pb-3 pt-2 text-decoration-none"
						>
							<span className="lesson-quiz-icon d-inline-flex align-items-center justify-content-center flex-shrink-0">
								<Play size={14} />
							</span>

							<div className="flex-grow-1" style={{ minWidth: 0 }}>
								<div className="lesson-quiz-title">Kuis Modul</div>
								<div className="lesson-quiz-subtitle">Uji pemahamanmu</div>
							</div>

							<ChevronRight size={16} className="lesson-quiz-chevron flex-shrink-0" />
						</Link>
					) : (
						<div
							aria-disabled="true"
							title="Selesaikan semua lesson terlebih dahulu untuk membuka kuis"
							className="d-flex align-items-center gap-3 px-3 pb-3 pt-2"
							style={{ opacity: 0.55, cursor: 'not-allowed' }}
						>
							<span className="lesson-quiz-icon d-inline-flex align-items-center justify-content-center flex-shrink-0">
								<Lock size={14} />
							</span>

							<div className="flex-grow-1" style={{ minWidth: 0 }}>
								<div className="lesson-quiz-title">Kuis Modul</div>
								<div className="lesson-quiz-subtitle">
									Selesaikan semua lesson ({completedCount}/{totalLessons})
								</div>
							</div>
						</div>
					)}
				</div>
			</div>
		</div>
	);
};

export default LessonSidebar;
