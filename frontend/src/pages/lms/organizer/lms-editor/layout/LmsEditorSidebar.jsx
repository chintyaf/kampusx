import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
	ChevronLeft,
	ChevronRight,
	FileText,
	Video,
	ClipboardList,
	Clock,
	Settings,
	HelpCircle,
	Plus,
	Loader2,
	X,
} from 'lucide-react';
import api from '@/api/axios';
import { notify } from '@/utils/notify';

const COLORS = {
	primary: '#0a6a9a',
	primaryBg: '#dff1fc',
	text: '#0f1e3d',
	muted: '#6b7488',
	border: '#e5e9f0',
	soft: '#f7f8fa',
	success: '#1a7f4b',
	successBg: '#e2f5ea',
	warning: '#a35b00',
	warningBg: '#fff1dc',
};

const SIDEBAR_WIDTH = 288;

// Ikon pembeda tipe lesson
const LESSON_TYPE_ICONS = {
	article: FileText,
	video: Video,
	quiz: ClipboardList,
};

const getLessonIcon = (type, size = 20) => {
	const Icon = LESSON_TYPE_ICONS[(type || 'article').toLowerCase()] || FileText;
	return <Icon size={size} />;
};

// Badge status lesson
const StatusBadge = ({ status }) => {
	const isPublished = (status || 'draft').toLowerCase() === 'published';
	return (
		<span
			style={{
				display: 'inline-block',
				padding: '1px 8px',
				borderRadius: 999,
				fontSize: 11,
				fontWeight: 600,
				lineHeight: '18px',
				color: isPublished ? COLORS.success : COLORS.warning,
				background: isPublished ? COLORS.successBg : COLORS.warningBg,
			}}
		>
			{isPublished ? 'Published' : 'Draft'}
		</span>
	);
};

// Item navigasi umum (dipakai Module, Lesson, dan Kuis)
const SidebarItem = ({ to, icon, title, subtitle, badge, end }) => (
	<NavLink
		to={to}
		end={end}
		style={({ isActive }) => ({
			display: 'flex',
			alignItems: 'center',
			gap: 12,
			padding: '14px 16px',
			textDecoration: 'none',
			color: COLORS.text,
			background: isActive ? COLORS.primaryBg : '#fff',
			borderLeft: `4px solid ${isActive ? COLORS.primary : 'transparent'}`,
			borderBottom: `1px solid ${COLORS.border}`,
		})}
	>
		<div style={{ color: COLORS.primary, flexShrink: 0 }}>{icon}</div>
		<div style={{ flex: 1, minWidth: 0 }}>
			<div
				style={{
					fontWeight: 600,
					fontSize: 14,
					lineHeight: 1.35,
					overflow: 'hidden',
					textOverflow: 'ellipsis',
					whiteSpace: 'nowrap',
				}}
				title={typeof title === 'string' ? title : undefined}
			>
				{title}
			</div>
			{subtitle}
			{badge && <div style={{ marginTop: 6 }}>{badge}</div>}
		</div>
		<ChevronRight size={18} color={COLORS.muted} style={{ flexShrink: 0 }} />
	</NavLink>
);

const SectionLabel = ({ children }) => (
	<div
		style={{
			padding: '12px 16px 8px',
			fontSize: 12,
			fontWeight: 700,
			color: COLORS.muted,
			textTransform: 'uppercase',
			letterSpacing: '0.5px',
			background: COLORS.soft,
		}}
	>
		{children}
	</div>
);

const LmsEditorSidebar = ({
	moduleId,
	learningId,
	module,
	refreshModule,
	loading,
	isMobile = false,
	open = false,
	onClose,
}) => {
	const navigate = useNavigate();
	const [creatingLesson, setCreatingLesson] = useState(false);
	const base = `/organizer/learning-path/${learningId}/modules/${moduleId}`;

	const lessons = module?.lessons || [];

	const handleAddLesson = async () => {
		if (creatingLesson) return;
		try {
			setCreatingLesson(true);
			const nextOrder = lessons.length + 1;
			const res = await api.post('/organizer/lms/lessons', {
				module_id: Number(moduleId),
				title: `Lesson ${nextOrder}`,
				type: 'article',
				duration_minutes: 10,
				order_index: nextOrder,
				status: 'draft',
			});

			if (res.data?.success && res.data?.data) {
				notify('success', 'Berhasil', 'Lesson baru berhasil dibuat');
				if (refreshModule) {
					await refreshModule();
				}
				navigate(`${base}/lessons/${res.data.data.id}`);
			}
		} catch (error) {
			console.error('Error creating lesson:', error);
			notify(
				'error',
				'Gagal',
				error.response?.data?.message || 'Gagal menambahkan lesson baru.',
			);
		} finally {
			setCreatingLesson(false);
		}
	};

	// Di mobile/tablet: sidebar jadi drawer fixed; di desktop: kolom biasa
	const asideStyle = isMobile
		? {
				position: 'fixed',
				top: 0,
				bottom: 0,
				left: 0,
				width: SIDEBAR_WIDTH,
				maxWidth: '85vw',
				zIndex: 1050,
				overflowY: 'auto',
				background: '#fff',
				borderRight: `1px solid ${COLORS.border}`,
				boxShadow: open ? '4px 0 24px rgba(15, 30, 61, 0.18)' : 'none',
				transform: open ? 'translateX(0)' : 'translateX(-100%)',
				transition: 'transform 0.25s ease',
			}
		: {
				width: SIDEBAR_WIDTH,
				height: '100%',
				overflowY: 'auto',
				background: '#fff',
				borderRight: `1px solid ${COLORS.border}`,
				flexShrink: 0,
			};

	return (
		<>
			{/* Backdrop untuk drawer */}
			{isMobile && open && (
				<div
					onClick={onClose}
					aria-hidden="true"
					style={{
						position: 'fixed',
						inset: 0,
						background: 'rgba(15, 30, 61, 0.45)',
						zIndex: 1040,
					}}
				/>
			)}

			<aside style={asideStyle} aria-hidden={isMobile && !open}>
				{/* Header */}
				<div style={{ padding: 16, borderBottom: `1px solid ${COLORS.border}` }}>
					<div
						style={{
							display: 'flex',
							alignItems: 'center',
							justifyContent: 'space-between',
							marginBottom: 12,
						}}
					>
						<NavLink
							to={`/organizer/learning-path/${learningId}`}
							style={{
								display: 'inline-flex',
								alignItems: 'center',
								gap: 4,
								color: COLORS.muted,
								textDecoration: 'none',
								fontSize: 14,
							}}
						>
							<ChevronLeft size={18} /> Kembali ke Learning Path
						</NavLink>
						{isMobile && (
							<button
								type="button"
								onClick={onClose}
								aria-label="Tutup menu"
								style={{
									border: 'none',
									background: 'transparent',
									color: COLORS.muted,
									cursor: 'pointer',
									padding: 4,
									display: 'flex',
								}}
							>
								<X size={20} />
							</button>
						)}
					</div>
					<h5
						style={{
							margin: 0,
							fontWeight: 700,
							color: COLORS.text,
							fontSize: 16,
							lineHeight: 1.4,
						}}
					>
						{loading && !module ? 'Memuat Module...' : module?.title || 'Module Editor'}
					</h5>
				</div>

				{/* 1. Tab Module (metadata) */}
				<SectionLabel>Pengaturan</SectionLabel>
				<SidebarItem
					to={`${base}/info`}
					icon={<Settings size={20} />}
					title="Informasi Module"
					subtitle={
						<small style={{ color: COLORS.muted }}>Judul, deskripsi, & metadata</small>
					}
				/>

				{/* 2. Daftar Lesson */}
				<SectionLabel>Lesson ({lessons.length})</SectionLabel>
				{lessons.map((lesson) => (
					<SidebarItem
						key={lesson.id}
						to={`${base}/lessons/${lesson.id}`}
						icon={getLessonIcon(lesson.type)}
						title={lesson.title}
						subtitle={
							<small
								style={{
									display: 'flex',
									alignItems: 'center',
									gap: 6,
									color: COLORS.muted,
									marginTop: 4,
									textTransform: 'capitalize',
								}}
							>
								{lesson.type || 'Article'} • <Clock size={13} />{' '}
								{lesson.duration_minutes || 0} min
							</small>
						}
						badge={<StatusBadge status={lesson.status} />}
					/>
				))}

				{/* Tombol tambah lesson */}
				<button
					type="button"
					onClick={handleAddLesson}
					disabled={creatingLesson}
					style={{
						display: 'flex',
						alignItems: 'center',
						justifyContent: 'center',
						gap: 8,
						width: '100%',
						padding: '14px 16px',
						border: 'none',
						borderBottom: `1px solid ${COLORS.border}`,
						background: '#fff',
						color: COLORS.primary,
						fontWeight: 600,
						fontSize: 14,
						cursor: creatingLesson ? 'not-allowed' : 'pointer',
						opacity: creatingLesson ? 0.7 : 1,
					}}
				>
					{creatingLesson ? (
						<>
							<Loader2 size={18} className="animate-spin" /> Menambahkan...
						</>
					) : (
						<>
							<Plus size={18} /> Tambah Lesson
						</>
					)}
				</button>

				{/* 3. Tab Kuis */}
				<SectionLabel>Evaluasi</SectionLabel>
				<SidebarItem
					to={`${base}/quiz`}
					icon={<HelpCircle size={20} />}
					title="Kuis Module"
					subtitle={
						<small style={{ color: COLORS.muted }}>
							{module?.quizzes?.length
								? `${module.quizzes.length} kuis tersedia`
								: 'Kelola soal & pengaturan kuis'}
						</small>
					}
				/>
			</aside>
		</>
	);
};

export default LmsEditorSidebar;
