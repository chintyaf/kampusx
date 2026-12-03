import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Container, Row, Col, Card, Form, Button, Alert, Spinner } from 'react-bootstrap';
import { Brain, ArrowRight, ChevronLeft } from 'lucide-react';
import api from '@/api/axios';

const FOCUS_STRATEGIES = [
	'Teknik Pomodoro (25 menit belajar, 5 menit istirahat)',
	'Matikan notifikasi hp & tutup tab browser lain',
	'Membuat catatan poin penting secara berkala',
	'Menggunakan earphone / musik fokus instrumental',
];

const ForethoughtPage = () => {
	const { slug, moduleId } = useParams();
	const navigate = useNavigate();

	const [moduleInfo, setModuleInfo] = useState(null);
	const [activeSession, setActiveSession] = useState(null);
	const [isLoading, setIsLoading] = useState(true);
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [error, setError] = useState(null);

	const [sessionGoal, setSessionGoal] = useState('');
	const [focusStrategy, setFocusStrategy] = useState(FOCUS_STRATEGIES[0]);
	const [estimatedTime, setEstimatedTime] = useState(25);
	const [confidence, setConfidence] = useState(3);

	const moduleUrl = slug
		? `/learner/learning-paths/${slug}/modules/${moduleId}`
		: `/learning`;
	const lessonsUrl = slug
		? `/learner/learning-paths/${slug}/modules/${moduleId}/lessons`
		: `/learning`;

	useEffect(() => {
		const controller = new AbortController();

		const loadInitial = async () => {
			setIsLoading(true);
			setError(null);
			try {
				const [moduleRes, activeRes] = await Promise.allSettled([
					api.get(`/lms/member/modules/${moduleId}/lessons`, {
						signal: controller.signal,
					}),
					api.get('/lms/member/srl-sessions/active', {
						signal: controller.signal,
					}),
				]);

				if (controller.signal.aborted) return;

				if (moduleRes.status === 'fulfilled') {
					setModuleInfo(moduleRes.value.data?.data?.module || null);
				}
				if (activeRes.status === 'fulfilled') {
					const existing = activeRes.value.data?.session || null;
					setActiveSession(existing);
					if (existing?.goal) setSessionGoal(existing.goal);
					if (Array.isArray(existing?.strategies) && existing.strategies[0]) {
						setFocusStrategy(existing.strategies[0]);
					}
					if (existing?.estimated_minutes) {
						setEstimatedTime(existing.estimated_minutes);
					}
					if (existing?.confidence_level) {
						setConfidence(existing.confidence_level);
					}
				}
			} catch (err) {
				if (err.code === 'ERR_CANCELED') return;
			} finally {
				if (!controller.signal.aborted) setIsLoading(false);
			}
		};

		loadInitial();
		return () => controller.abort();
	}, [moduleId]);

	const handleSubmit = async (e) => {
		e.preventDefault();
		if (isSubmitting) return;

		setIsSubmitting(true);
		setError(null);

		try {
			if (activeSession) {
				if (activeSession.status === 'planned') {
					await api.patch(`/lms/member/srl-sessions/${activeSession.id}/start`);
				}
				navigate(lessonsUrl);
				return;
			}

			await api.post('/lms/member/srl-sessions', {
				goal: sessionGoal.trim(),
				strategies: focusStrategy ? [focusStrategy] : [],
				estimated_minutes: estimatedTime,
				confidence_level: confidence,
				start_immediately: true,
			});

			navigate(lessonsUrl);
		} catch (err) {
			const message =
				err?.response?.data?.message ||
				'Gagal menyimpan rencana belajar. Silakan coba lagi.';
			setError(message);
		} finally {
			setIsSubmitting(false);
		}
	};

	if (isLoading) {
		return (
			<div
				className="d-flex align-items-center justify-content-center"
				style={{ background: '#f8fafc', minHeight: '70vh' }}
			>
				<div className="text-center">
					<Spinner animation="border" variant="primary" className="mb-2" />
					<div className="text-muted small">Memuat persiapan sesi belajar...</div>
				</div>
			</div>
		);
	}

	return (
		<div style={{ background: '#f8fafc', minHeight: '100vh', paddingBottom: 48 }}>
			{/* Top Navbar */}
			<div style={{ background: '#fff', borderBottom: '1px solid #e2e8f0', padding: '16px 0' }}>
				<Container>
					<div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
						<button
							type="button"
							onClick={() => navigate(moduleUrl)}
							style={{
								background: 'none',
								border: 'none',
								display: 'flex',
								alignItems: 'center',
								color: '#64748b',
								fontSize: 14,
								fontWeight: 600,
								padding: 0,
							}}
						>
							<ChevronLeft size={18} /> Kembali
						</button>
						<div style={{ width: 1, height: 20, background: '#cbd5e1' }} />
						<span style={{ fontSize: 13, fontWeight: 700, color: '#0f172a' }}>
							Self-Regulated Learning (SRL) Cycle
						</span>
					</div>
				</Container>
			</div>

			<Container style={{ paddingTop: 32 }}>
				<Row className="justify-content-center">
					<Col lg={8}>
						{/* Header info */}
						<div style={{ marginBottom: 24 }}>
							<span
								style={{
									display: 'inline-block',
									fontSize: 10,
									fontWeight: 700,
									color: '#0369a1',
									background: '#e0f2fe',
									borderRadius: 999,
									padding: '3px 10px',
									marginBottom: 8,
									textTransform: 'uppercase',
								}}
							>
								Fase 1: Forethought &amp; Planning
							</span>
							<h2 style={{ fontSize: 24, fontWeight: 800, color: '#0f172a', margin: 0 }}>
								Persiapkan Sesi Belajarmu
							</h2>
							<p style={{ fontSize: 14, color: '#64748b', margin: '4px 0 0' }}>
								Modul:{' '}
								<strong style={{ color: '#0f172a' }}>
									{moduleInfo?.title || `Modul #${moduleId}`}
								</strong>
							</p>
						</div>

						{activeSession && (
							<Alert variant="info" className="d-flex align-items-center justify-content-between gap-3">
								<div className="small">
									Kamu sudah memiliki sesi SRL aktif (<strong>{activeSession.goal}</strong>). Lanjutkan langsung ke materi modul ini.
								</div>
								<Button
									variant="primary"
									size="sm"
									onClick={() => navigate(lessonsUrl)}
									className="flex-shrink-0"
								>
									Lanjut ke Materi
								</Button>
							</Alert>
						)}

						{error && (
							<Alert variant="danger" dismissible onClose={() => setError(null)}>
								{error}
							</Alert>
						)}

						{/* SRL Intro alert */}
						<Card
							style={{
								background: '#f8fafc',
								borderRadius: 16,
								border: '1px dashed #cbd5e1',
								padding: 16,
								marginBottom: 24,
								display: 'flex',
								flexDirection: 'row',
								gap: 12,
								alignItems: 'flex-start',
							}}
						>
							<Brain size={24} color="#00699e" style={{ flexShrink: 0, marginTop: 2 }} />
							<div>
								<h6 style={{ margin: '0 0 4px', fontSize: 13, fontWeight: 700, color: '#0f172a' }}>
									Kenapa merencanakan penting?
								</h6>
								<p style={{ margin: 0, fontSize: 12, color: '#64748b', lineHeight: 1.5 }}>
									Menetapkan tujuan (Goal Setting) dan memilih strategi belajar (Strategic Planning) terbukti secara akademis meningkatkan fokus dan daya ingat materi hingga 40%.
								</p>
							</div>
						</Card>

						{/* Goal Setting Form */}
						<Card
							style={{
								borderRadius: 16,
								border: '1px solid #e2e8f0',
								boxShadow: '0 4px 6px -1px rgba(0,0,0,0.02)',
								padding: 24,
							}}
						>
							<Form onSubmit={handleSubmit}>
								{/* Goal input */}
								<Form.Group className="mb-4">
									<Form.Label style={{ fontWeight: 700, fontSize: 13, color: '#0f172a', marginBottom: 8 }}>
										1. Apa target/sasaran utamamu dalam sesi belajar ini?
									</Form.Label>
									<Form.Control
										type="text"
										required
										disabled={Boolean(activeSession)}
										placeholder="Contoh: Menguasai konsep dasar dan latihan pada modul ini"
										value={sessionGoal}
										onChange={(e) => setSessionGoal(e.target.value)}
										style={{ borderRadius: 10, padding: '12px 16px', fontSize: 14 }}
									/>
									<Form.Text className="text-muted" style={{ fontSize: 11 }}>
										Tuliskan secara spesifik apa yang ingin kamu ingat atau praktikkan dari modul ini.
									</Form.Text>
								</Form.Group>

								{/* Focus Strategy selection */}
								<Form.Group className="mb-4">
									<Form.Label style={{ fontWeight: 700, fontSize: 13, color: '#0f172a', marginBottom: 8 }}>
										2. Strategi apa yang akan kamu gunakan agar tetap fokus?
									</Form.Label>
									<Form.Select
										disabled={Boolean(activeSession)}
										value={focusStrategy}
										onChange={(e) => setFocusStrategy(e.target.value)}
										style={{ borderRadius: 10, padding: '12px 16px', fontSize: 14 }}
									>
										{FOCUS_STRATEGIES.map((strategy) => (
											<option key={strategy} value={strategy}>
												{strategy}
											</option>
										))}
									</Form.Select>
								</Form.Group>

								{/* Slider */}
								<Form.Group className="mb-4">
									<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
										<Form.Label style={{ fontWeight: 700, fontSize: 13, color: '#0f172a', margin: 0 }}>
											3. Berapa menit estimasi waktu yang kamu siapkan?
										</Form.Label>
										<span
											style={{
												fontSize: 14,
												fontWeight: 700,
												color: '#00699e',
												background: '#f0f9ff',
												padding: '4px 10px',
												borderRadius: 8,
											}}
										>
											{estimatedTime} Menit
										</span>
									</div>
									<Form.Range
										min={5}
										max={60}
										step={5}
										disabled={Boolean(activeSession)}
										value={estimatedTime}
										onChange={(e) => setEstimatedTime(Number(e.target.value))}
									/>
									<div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#94a3b8' }}>
										<span>5 Menit</span>
										<span>60 Menit</span>
									</div>
								</Form.Group>

								{/* Self-efficacy estimation */}
								<Form.Group className="mb-4">
									<Form.Label style={{ fontWeight: 700, fontSize: 13, color: '#0f172a', marginBottom: 8 }}>
										4. Seberapa yakin kamu bisa menyelesaikan modul ini hari ini?
									</Form.Label>
									<div style={{ display: 'flex', gap: 8 }}>
										{[1, 2, 3, 4, 5].map((num) => (
											<button
												type="button"
												key={num}
												disabled={Boolean(activeSession)}
												onClick={() => setConfidence(num)}
												style={{
													flex: 1,
													padding: '10px',
													borderRadius: 10,
													border: confidence === num ? '2.5px solid #00699e' : '1px solid #cbd5e1',
													background: confidence === num ? '#f0f9ff' : '#fff',
													color: confidence === num ? '#00699e' : '#64748b',
													fontWeight: 700,
													fontSize: 13,
													transition: 'all 0.15s ease',
												}}
											>
												{num === 1 ? 'Kurang Yakin' : num === 5 ? 'Sangat Yakin' : num}
											</button>
										))}
									</div>
								</Form.Group>

								{/* Submit button */}
								<Button
									type="submit"
									disabled={isSubmitting}
									style={{
										width: '100%',
										background: '#00699e',
										border: 'none',
										borderRadius: 12,
										padding: '14px 20px',
										fontSize: 15,
										fontWeight: 700,
										display: 'flex',
										alignItems: 'center',
										justifyContent: 'center',
										gap: 8,
									}}
								>
									{isSubmitting ? (
										<Spinner size="sm" animation="border" />
									) : (
										<>
											{activeSession ? 'Lanjutkan ke Materi Modul' : 'Mulai Sesi Belajar'}
											<ArrowRight size={18} />
										</>
									)}
								</Button>
							</Form>
						</Card>
					</Col>
				</Row>
			</Container>
		</div>
	);
};

export default ForethoughtPage;
