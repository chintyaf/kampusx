import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { Container, Row, Col, Card, Button, Modal, Spinner, Alert } from 'react-bootstrap';
import { motion } from 'framer-motion';
import {
	Award,
	CheckCircle,
	Sparkles,
	ArrowRight,
	Share2,
	ExternalLink,
	ChevronLeft,
	Check,
	Copy,
	GraduationCap,
	BookOpen,
	Lock,
} from 'lucide-react';
import api from '@/api/axios';

const formatDurationFromSeconds = (seconds) => {
	if (!seconds || Number.isNaN(Number(seconds))) return '-';
	const total = Math.max(0, Math.round(Number(seconds)));
	const mins = Math.floor(total / 60);
	const secs = total % 60;
	if (mins === 0) return `${secs}d`;
	return `${mins}m ${secs}s`;
};

const formatIndonesianDate = (isoString) => {
	const date = isoString ? new Date(isoString) : new Date();
	if (Number.isNaN(date.getTime())) return '-';
	return new Intl.DateTimeFormat('id-ID', {
		day: 'numeric',
		month: 'long',
		year: 'numeric',
	}).format(date);
};

const ModuleCompletionPage = () => {
	const { slug, moduleId } = useParams();
	const navigate = useNavigate();
	const location = useLocation();
	const resultState = location.state || {};

	const [learningPath, setLearningPath] = useState(null);
	const [progressData, setProgressData] = useState(null);
	const [achievementsData, setAchievementsData] = useState(null);
	const [quizOutcome, setQuizOutcome] = useState(null);
	const [isLoading, setIsLoading] = useState(true);
	const [error, setError] = useState(null);

	const [copied, setCopied] = useState(false);
	const [shareModalOpen, setShareModalOpen] = useState(false);

	const pathUrl = slug ? `/learner/learning-paths/${slug}` : '/learning';
	const moduleUrl = slug
		? `/learner/learning-paths/${slug}/modules/${moduleId}`
		: '/learning';
	const certificateUrl = slug
		? `/learner/learning-paths/${slug}/certificate`
		: '/learner/badges';

	const fetchCompletionData = useCallback(
		async (signal) => {
			if (!slug || !moduleId) {
				setError('Parameter modul atau learning path tidak lengkap.');
				setIsLoading(false);
				return;
			}

			setIsLoading(true);
			setError(null);

			try {
				const [pathRes, progressRes, achievementsRes, quizRes] = await Promise.allSettled([
					api.get(`/lms/member/learning-paths/${slug}`, { signal }),
					api.get(`/lms/member/learning-paths/${slug}/progress`, { signal }),
					api.get(`/lms/member/learning-paths/${slug}/achievements`, { signal }),
					api.get(`/lms/member/modules/${moduleId}/quiz/result`, { signal }),
				]);

				if (signal?.aborted) return;

				if (pathRes.status === 'rejected' && progressRes.status === 'rejected') {
					throw pathRes.reason || progressRes.reason;
				}

				if (pathRes.status === 'fulfilled') {
					setLearningPath(pathRes.value.data?.data || null);
				}
				if (progressRes.status === 'fulfilled') {
					setProgressData(progressRes.value.data?.data || null);
				}
				if (achievementsRes.status === 'fulfilled') {
					setAchievementsData(achievementsRes.value.data?.data || null);
				}
				if (quizRes.status === 'fulfilled') {
					const qData = quizRes.value.data?.data || quizRes.value.data || null;
					setQuizOutcome(qData?.outcome || qData || null);
				}
			} catch (err) {
				if (err.code === 'ERR_CANCELED') return;
				setError(
					err?.response?.data?.message || 'Gagal memuat data kelulusan modul.',
				);
			} finally {
				if (!signal?.aborted) setIsLoading(false);
			}
		},
		[slug, moduleId],
	);

	useEffect(() => {
		const controller = new AbortController();
		fetchCompletionData(controller.signal);
		return () => controller.abort();
	}, [fetchCompletionData]);

	const modules = progressData?.modules || [];
	const currentModIdx = modules.findIndex((m) => String(m.id) === String(moduleId));
	const currentModule = currentModIdx >= 0 ? modules[currentModIdx] : null;
	const nextModule =
		currentModIdx >= 0 && currentModIdx < modules.length - 1
			? modules[currentModIdx + 1]
			: null;

	const isModuleCompleted = Boolean(
		currentModule?.status === 'completed' ||
			progressData?.is_completed ||
			(quizOutcome?.score !== undefined &&
				quizOutcome?.passingScore !== undefined &&
				quizOutcome.score >= quizOutcome.passingScore),
	);

	const isAllCompleted = Boolean(
		progressData?.is_completed ||
			achievementsData?.is_completed ||
			(modules.length > 0 && modules.every((m) => m.status === 'completed')),
	);

	const finalScore = resultState.score ?? quizOutcome?.score ?? null;
	const durationStr =
		resultState.duration ||
		(quizOutcome?.durationSeconds ? formatDurationFromSeconds(quizOutcome.durationSeconds) : '-');
	const readinessLevel = resultState.readiness || quizOutcome?.readiness || 'SIAP';

	const latestBadge = achievementsData?.badges?.[0] || null;
	const badgeInfo = latestBadge
		? {
				title: latestBadge.name,
				description:
					latestBadge.description ||
					`Diperoleh setelah menyelesaikan ${currentModule?.title || 'modul ini'}.`,
			}
		: {
				title: currentModule?.title || `Modul #${moduleId} Selesai`,
				description:
					'Selamat! Kamu telah menyelesaikan seluruh materi dan evaluasi pada modul ini.',
			};

	const credentialId =
		latestBadge?.code ||
		achievementsData?.certificate?.certificate_number ||
		`MOD-${moduleId}`;
	const earnedDate = formatIndonesianDate(latestBadge?.awarded_at);

	const shareUrl = `${window.location.origin}/learner/learning-paths/${slug}/modules/${moduleId}/completed`;

	const handleCopyShareLink = () => {
		navigator.clipboard.writeText(shareUrl);
		setCopied(true);
		setTimeout(() => setCopied(false), 2500);
	};

	if (isLoading) {
		return (
			<div
				className="d-flex align-items-center justify-content-center"
				style={{ background: '#F8FAFC', minHeight: '70vh' }}
			>
				<div className="text-center">
					<Spinner animation="border" variant="primary" className="mb-2" />
					<div className="text-muted small">Memuat hasil penyelesaian modul...</div>
				</div>
			</div>
		);
	}

	if (error) {
		return (
			<div
				className="d-flex align-items-center justify-content-center p-4"
				style={{ background: '#F8FAFC', minHeight: '70vh' }}
			>
				<div className="text-center" style={{ maxWidth: 440 }}>
					<Alert variant="danger">{error}</Alert>
					<div className="d-flex justify-content-center gap-2">
						<Button variant="outline-secondary" onClick={() => navigate(pathUrl)}>
							Kembali
						</Button>
						<Button variant="primary" onClick={() => fetchCompletionData()}>
							Coba Lagi
						</Button>
					</div>
				</div>
			</div>
		);
	}

	if (!isModuleCompleted) {
		return (
			<div
				className="d-flex align-items-center justify-content-center p-4"
				style={{ background: '#F8FAFC', minHeight: '70vh' }}
			>
				<Card className="border-0 shadow-sm rounded-4 p-5 text-center" style={{ maxWidth: 480 }}>
					<div
						className="rounded-circle d-inline-flex align-items-center justify-content-center p-3 mb-3 mx-auto"
						style={{ background: '#F1F5F9', color: '#64748B' }}
					>
						<Lock size={36} />
					</div>
					<h4 className="fw-bold text-dark mb-2">Modul Belum Selesai</h4>
					<p className="text-muted small mb-4">
						Selesaikan seluruh materi dan kuis pada modul{' '}
						<strong>{currentModule?.title || `#${moduleId}`}</strong> terlebih dahulu.
					</p>
					<Button
						variant="primary"
						className="rounded-pill px-4 py-2 fw-semibold"
						onClick={() => navigate(moduleUrl)}
					>
						Lanjutkan Modul
					</Button>
				</Card>
			</div>
		);
	}

	return (
		<div style={{ background: '#F8FAFC', minHeight: '100vh', paddingBottom: 100 }}>
			{/* Top Navbar Bar */}
			<div className="bg-white border-bottom py-3 mb-4 shadow-2xs">
				<Container>
					<div className="d-flex align-items-center justify-content-between">
						<div className="d-flex align-items-center gap-3">
							<Button
								variant="light"
								className="rounded-circle p-2 border"
								onClick={() => navigate(moduleUrl)}
							>
								<ChevronLeft size={20} />
							</Button>
							<div>
								<div className="d-flex align-items-center gap-2">
									<span className="badge bg-success-subtle text-success px-2 py-1 rounded-pill small fw-semibold">
										Modul Selesai ✓
									</span>
									<span className="text-muted small">
										• {learningPath?.title || 'Learning Path'}
									</span>
								</div>
								<h1 className="h6 fw-bold mb-0 text-dark">
									{currentModule?.title || `Modul #${moduleId}`}
								</h1>
							</div>
						</div>

						<Button
							variant="outline-secondary"
							size="sm"
							className="rounded-pill px-3 d-none d-md-flex align-items-center gap-1.5"
							onClick={() => navigate('/learner/badges')}
						>
							<Award size={16} />
							Koleksi Lencana
						</Button>
					</div>
				</Container>
			</div>

			<Container>
				<Row className="justify-content-center">
					<Col lg={9} xl={8}>
						{/* HERO CELEBRATION HEADER */}
						<motion.div
							initial={{ opacity: 0, y: 25 }}
							animate={{ opacity: 1, y: 0 }}
							transition={{ duration: 0.6 }}
							className="text-center mb-4"
						>
							<div
								className="d-inline-flex align-items-center gap-2 px-3 py-1.5 rounded-pill mb-3 shadow-2xs"
								style={{
									background: 'linear-gradient(135deg, #FEF3C7 0%, #FDE68A 100%)',
									border: '1px solid #FCD34D',
									color: '#92400E',
									fontSize: '0.85rem',
									fontWeight: 700,
								}}
							>
								<Sparkles size={16} className="text-amber-600" />
								SELAMAT! MODUL BERHASIL DISELESAIKAN
							</div>

							<h2 className="display-6 fw-extrabold text-slate-900 mb-2" style={{ fontWeight: 800 }}>
								Kamu Menyelesaikan Modul Ini! 🎉
							</h2>
							<p className="text-muted mx-auto" style={{ maxWidth: 580, fontSize: '0.98rem' }}>
								Kerja luar biasa! Kamu telah menuntaskan seluruh materi, latihan refleksi SRL, dan evaluasi sumatif pada modul ini.
							</p>
						</motion.div>

						{/* BADGE SHOWCASE CARD */}
						<motion.div
							initial={{ scale: 0.95, opacity: 0 }}
							animate={{ scale: 1, opacity: 1 }}
							transition={{ duration: 0.5, delay: 0.1 }}
						>
							<Card
								className="border-0 shadow-lg rounded-4 overflow-hidden mb-4"
								style={{
									background: 'radial-gradient(ellipse at top, #1E293B 0%, #0F172A 100%)',
									color: '#FFF',
									position: 'relative',
								}}
							>
								<Card.Body className="p-4 p-md-5 text-center position-relative">
									<div className="d-flex justify-content-between align-items-center mb-3">
										<span
											className="badge rounded-pill px-3 py-1.5"
											style={{
												background: 'rgba(255,255,255,0.12)',
												border: '1px solid rgba(255,255,255,0.2)',
												fontSize: '0.75rem',
												letterSpacing: '0.05em',
											}}
										>
											{latestBadge ? 'VERIFIED BADGE' : 'MODULE COMPLETION'}
										</span>
										<span className="font-monospace text-warning small opacity-90">
											{credentialId}
										</span>
									</div>

									{/* BADGE MEDALLION */}
									<div className="my-4 position-relative d-inline-block">
										<div
											className="rounded-circle d-flex align-items-center justify-content-center mx-auto shadow-2xl"
											style={{
												width: 120,
												height: 120,
												background: 'linear-gradient(135deg, #F59E0B 0%, #D97706 50%, #B45309 100%)',
												border: '5px solid #FEF3C7',
												boxShadow: '0 0 40px rgba(245, 158, 11, 0.45)',
											}}
										>
											<Award size={56} className="text-white" />
										</div>

										<div
											style={{
												position: 'absolute',
												bottom: -4,
												right: -4,
												background: '#10B981',
												color: '#FFF',
												borderRadius: '50%',
												padding: 6,
												border: '3px solid #0F172A',
											}}
										>
											<CheckCircle size={18} />
										</div>
									</div>

									<h3 className="fw-bold text-white mb-2" style={{ fontSize: '1.5rem' }}>
										{badgeInfo.title}
									</h3>
									<p
										className="text-slate-300 mx-auto mb-4"
										style={{ maxWidth: 520, fontSize: '0.92rem', lineHeight: 1.6 }}
									>
										{badgeInfo.description}
									</p>

									<div className="d-flex flex-wrap align-items-center justify-content-center gap-2 mb-4">
										<span
											className="badge px-3 py-2 rounded-pill"
											style={{
												background: 'rgba(255,255,255,0.08)',
												color: '#CBD5E1',
												fontSize: '0.78rem',
											}}
										>
											Diperoleh: {earnedDate}
										</span>
									</div>

									<div className="d-flex flex-wrap align-items-center justify-content-center gap-2 pt-3 border-top border-slate-800">
										<Button
											variant="warning"
											className="fw-bold px-4 py-2 rounded-pill d-inline-flex align-items-center gap-2 shadow-sm text-slate-900"
											onClick={() => navigate('/learner/badges')}
										>
											<Award size={16} />
											Lihat Semua Badge &amp; Sertifikat
										</Button>

										<Button
											variant="outline-light"
											className="px-4 py-2 rounded-pill d-inline-flex align-items-center gap-2"
											onClick={() => setShareModalOpen(true)}
										>
											<Share2 size={16} />
											Bagikan Pencapaian
										</Button>
									</div>
								</Card.Body>
							</Card>
						</motion.div>

						{/* SUMMARY STATS GRID */}
						<Row className="g-3 mb-4">
							<Col xs={6} md={4}>
								<div className="bg-white p-3 rounded-4 border shadow-2xs text-center h-100">
									<div className="text-muted small mb-1 fw-semibold">Skor Kuis Akhir</div>
									<div className="h4 fw-bold text-slate-900 mb-0">
										{finalScore !== null ? `${finalScore}%` : '-'}
									</div>
									<span className="text-success small fw-semibold">Lulus</span>
								</div>
							</Col>
							<Col xs={6} md={4}>
								<div className="bg-white p-3 rounded-4 border shadow-2xs text-center h-100">
									<div className="text-muted small mb-1 fw-semibold">Durasi Evaluasi</div>
									<div className="h4 fw-bold text-slate-900 mb-0">{durationStr}</div>
									<span className="text-muted small">Fokus Efektif</span>
								</div>
							</Col>
							<Col xs={12} md={4}>
								<div className="bg-white p-3 rounded-4 border shadow-2xs text-center h-100">
									<div className="text-muted small mb-1 fw-semibold">SRL Readiness</div>
									<div className="h4 fw-bold text-emerald-600 mb-0">{readinessLevel}</div>
									<span className="text-success small fw-semibold">Metakognisi Siap</span>
								</div>
							</Col>
						</Row>

						{/* KONDISI A: SEMUA MODUL SELESAI -> DAPAT SERTIFIKAT */}
						{isAllCompleted ? (
							<Card
								className="border-0 shadow-lg rounded-4 overflow-hidden position-relative mb-4"
								style={{
									background: 'linear-gradient(135deg, #0B2545 0%, #134E5E 50%, #1E3A8A 100%)',
									color: '#FFF',
									border: '2px solid #F59E0B',
								}}
							>
								<Card.Body className="p-4 p-md-5">
									<Row className="align-items-center g-4">
										<Col md={8}>
											<div className="d-flex align-items-center gap-2 mb-2">
												<span className="badge bg-warning text-dark px-3 py-1 rounded-pill fw-bold small">
													KURIKULUM TUNTAS 100%
												</span>
												<span className="text-cyan-200 small">
													Semua modul berhasil diselesaikan
												</span>
											</div>
											<h3 className="fw-bold text-white mb-2" style={{ fontSize: '1.5rem' }}>
												Selamat! Kamu Resmi Lulus dari {learningPath?.title}
											</h3>
											<p className="text-cyan-100 small mb-4 leading-relaxed" style={{ maxWidth: 520 }}>
												Seluruh modul dan evaluasi telah kamu selesaikan. Buka halaman sertifikat untuk melihat dan mencetak sertifikat kelulusan resmimu.
											</p>

											<div className="d-flex flex-wrap align-items-center gap-3">
												<Button
													variant="warning"
													size="lg"
													className="fw-extrabold px-4 py-2.5 rounded-pill shadow-lg d-inline-flex align-items-center gap-2 text-slate-950"
													onClick={() => navigate(certificateUrl)}
												>
													<GraduationCap size={20} />
													Buka &amp; Klaim Sertifikat Kelulusan
												</Button>

												<Button
													variant="outline-light"
													className="px-4 py-2.5 rounded-pill"
													onClick={() => navigate('/learning')}
												>
													Ke Dashboard Belajar
												</Button>
											</div>
										</Col>

										<Col md={4} className="text-center">
											<div
												className="bg-white/10 backdrop-blur-md p-4 rounded-3 border border-white/20 text-center mx-auto shadow-inner"
												style={{ maxWidth: 220 }}
											>
												<div className="mx-auto rounded-circle bg-amber-400 text-slate-900 p-3 d-inline-flex mb-3 shadow-md">
													<GraduationCap size={36} />
												</div>
												<div className="fw-bold text-white small">CERTIFICATE OF COMPLETION</div>
												<div className="text-cyan-200 font-monospace text-xs mt-1">
													KampusX Institute
												</div>
											</div>
										</Col>
									</Row>
								</Card.Body>
							</Card>
						) : (
							/* KONDISI B: MASIH ADA MODUL SELANJUTNYA */
							<Card className="border-0 shadow-sm rounded-4 p-4 mb-4 bg-white">
								<div className="d-flex align-items-center justify-content-between mb-3 flex-wrap gap-2">
									<div>
										<span className="text-primary text-uppercase fw-bold small">
											Langkah Selanjutnya di Kurikulum
										</span>
										<h4 className="h6 fw-bold text-dark mb-0">
											Lanjutkan ke Modul Berikutnya
										</h4>
									</div>
									{modules.length > 0 && currentModIdx >= 0 && (
										<span className="badge bg-light text-muted border px-3 py-1.5 rounded-pill small">
											Modul {currentModIdx + 1} dari {modules.length}
										</span>
									)}
								</div>

								{nextModule ? (
									<div
										className="p-3 rounded-3 border d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3 mb-3"
										style={{ background: '#F8FAFC' }}
									>
										<div className="d-flex align-items-center gap-3">
											<div
												className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0"
												style={{
													width: 44,
													height: 44,
													background: '#E0F2FE',
													color: '#0284C7',
													fontWeight: 800,
												}}
											>
												{currentModIdx + 2}
											</div>
											<div>
												<h5 className="h6 fw-bold text-dark mb-1">{nextModule.title}</h5>
												{nextModule.description && (
													<p className="text-muted small mb-0 line-clamp-1">
														{nextModule.description}
													</p>
												)}
												<span className="text-muted small">
													{nextModule.total_lessons || 0} Lessons
												</span>
											</div>
										</div>

										<Button
											variant="primary"
											className="px-4 py-2 rounded-pill fw-semibold text-nowrap d-inline-flex align-items-center gap-2 align-self-start align-self-md-center"
											onClick={() =>
												navigate(
													`/learner/learning-paths/${slug}/modules/${nextModule.id}`,
												)
											}
										>
											<span>Mulai Modul Ini</span>
											<ArrowRight size={16} />
										</Button>
									</div>
								) : null}

								<div className="d-flex align-items-center justify-content-between pt-2 border-top text-muted small">
									<span>
										Selesaikan seluruh kurikulum untuk membuka <strong>Sertifikat Resmi KampusX</strong>.
									</span>
									<Button
										variant="link"
										className="p-0 text-decoration-none fw-semibold text-primary"
										onClick={() => navigate(pathUrl)}
									>
										Lihat Roadmap Kurikulum ➔
									</Button>
								</div>
							</Card>
						)}

						{/* BOTTOM ACTION BUTTONS */}
						<div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mt-4">
							<Button
								variant="outline-secondary"
								className="rounded-pill px-4 py-2 fw-semibold d-inline-flex align-items-center gap-2"
								onClick={() => navigate(pathUrl)}
							>
								<BookOpen size={16} />
								Kembali ke Roadmap Learning Path
							</Button>

							<Button
								variant="primary"
								className="rounded-pill px-4 py-2 fw-semibold d-inline-flex align-items-center gap-2"
								onClick={() => navigate('/learning')}
							>
								Ke Learning Dashboard
								<ArrowRight size={16} />
							</Button>
						</div>
					</Col>
				</Row>
			</Container>

			{/* MODAL BAGIKAN PENCAPAIAN */}
			<Modal show={shareModalOpen} onHide={() => setShareModalOpen(false)} centered>
				<Modal.Header closeButton>
					<Modal.Title className="h6 fw-bold">Bagikan Pencapaian Belajar</Modal.Title>
				</Modal.Header>
				<Modal.Body className="p-4">
					<div className="text-center mb-4">
						<div
							className="rounded-circle d-inline-flex align-items-center justify-content-center p-3 mb-2"
							style={{ background: '#FEF3C7', color: '#D97706' }}
						>
							<Award size={36} />
						</div>
						<h5 className="fw-bold mb-1">{badgeInfo.title}</h5>
						<p className="text-muted small mb-0">
							{currentModule?.title} • {learningPath?.title}
						</p>
					</div>

					<div className="mb-3">
						<label className="form-label small fw-bold text-dark">
							Link Pencapaian:
						</label>
						<div className="input-group">
							<input
								type="text"
								readOnly
								className="form-control font-monospace small"
								value={shareUrl}
							/>
							<Button
								variant={copied ? 'success' : 'primary'}
								onClick={handleCopyShareLink}
								className="d-inline-flex align-items-center gap-1.5"
							>
								{copied ? <Check size={16} /> : <Copy size={16} />}
								{copied ? 'Tersalin!' : 'Salin'}
							</Button>
						</div>
					</div>

					<div className="d-flex flex-column gap-2 pt-2">
						<Button
							variant="outline-primary"
							className="w-100 fw-semibold py-2 d-inline-flex align-items-center justify-content-center gap-2"
							onClick={() => {
								const linkedInUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`;
								window.open(linkedInUrl, '_blank');
							}}
						>
							<ExternalLink size={16} />
							Bagikan ke LinkedIn
						</Button>
					</div>
				</Modal.Body>
			</Modal>
		</div>
	);
};

export default ModuleCompletionPage;
