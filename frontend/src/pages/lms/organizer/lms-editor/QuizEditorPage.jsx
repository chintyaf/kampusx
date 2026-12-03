import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useParams, useOutletContext } from 'react-router-dom';
import {
	Form,
	Button,
	Card,
	Row,
	Col,
	Badge,
	Spinner,
	Nav,
	Modal,
	InputGroup,
} from 'react-bootstrap';
import {
	Plus,
	Trash2,
	Save,
	FileText,
	ChevronDown,
	ChevronUp,
	ArrowUp,
	ArrowDown,
	Copy,
} from 'lucide-react';
import api from '@/api/axios';
import { notify } from '@/utils/notify';

// ── Konstanta & helper ───────────────────────────────────────────────────────
// Sesuaikan `value` dengan format yang diterima backend jika berbeda.
const BLOOM_LEVELS = [
	{ value: 'C1', label: 'C1 – Mengingat' },
	{ value: 'C2', label: 'C2 – Memahami' },
	{ value: 'C3', label: 'C3 – Menerapkan' },
	{ value: 'C4', label: 'C4 – Menganalisis' },
	{ value: 'C5', label: 'C5 – Mengevaluasi' },
	{ value: 'C6', label: 'C6 – Mencipta' },
];

const OPTION_LABELS = ['A', 'B', 'C', 'D'];

let keySeq = 0;
const uid = (prefix = 'k') => `${prefix}-${Date.now()}-${++keySeq}`;
const isDraftId = (id) => typeof id === 'string' && id.startsWith('draft-');

const newOption = (label, index) => ({
	option_label: label,
	option_text: '',
	is_correct: index === 0,
	order_index: index + 1,
});

const newQuestion = () => ({
	_key: uid('q'),
	question_text: '',
	bloom_level: '',
	explanation: '',
	options: OPTION_LABELS.map(newOption),
});

const normalizeQuestion = (qs) => ({
	...qs,
	_key: qs.id ? `q-${qs.id}` : uid('q'),
	question_text: qs.question_text ?? '',
	bloom_level: qs.bloom_level ?? '',
	explanation: qs.explanation ?? '',
	options:
		Array.isArray(qs.options) && qs.options.length
			? qs.options.map((opt, i) => ({
					...opt,
					option_label: opt.option_label || String.fromCharCode(65 + i),
					option_text: opt.option_text ?? '',
					is_correct: Boolean(opt.is_correct),
					order_index: opt.order_index || i + 1,
				}))
			: OPTION_LABELS.map(newOption),
});

const normalizeQuiz = (q) => ({
	...q,
	title: q.title ?? '',
	description: q.description ?? '',
	bloom_level: q.bloom_level ?? '',
	passing_score: q.passing_score ?? 70,
	time_limit_minutes: q.time_limit_minutes ?? '',
	lesson_id: q.lesson_id ?? null,
	questions:
		Array.isArray(q.questions) && q.questions.length
			? q.questions.map(normalizeQuestion)
			: [newQuestion()],
});

// Representasi ringkas bagian yang bisa diedit → dipakai untuk deteksi "dirty".
const snapshotOf = (quiz) =>
	JSON.stringify({
		title: quiz.title ?? '',
		description: quiz.description ?? '',
		bloom_level: quiz.bloom_level ?? '',
		passing_score: String(quiz.passing_score ?? ''),
		time_limit_minutes: String(quiz.time_limit_minutes ?? ''),
		lesson_id: quiz.lesson_id ?? null,
		questions: (quiz.questions ?? []).map((q) => ({
			t: q.question_text ?? '',
			b: q.bloom_level ?? '',
			e: q.explanation ?? '',
			o: (q.options ?? []).map((o) => [o.option_text ?? '', Boolean(o.is_correct)]),
		})),
	});

const scoreOf = (quiz) =>
	quiz.passing_score === '' || quiz.passing_score == null ? 70 : Number(quiz.passing_score);

const validateQuiz = (quiz) => {
	if (!quiz.title?.trim()) return 'Nama kuis wajib diisi.';

	const score = scoreOf(quiz);
	if (Number.isNaN(score) || score < 0 || score > 100) {
		return 'Passing score harus antara 0 dan 100.';
	}

	const questions = quiz.questions ?? [];
	if (!questions.some((q) => q.question_text.trim())) {
		return 'Isi minimal satu pertanyaan.';
	}

	for (let i = 0; i < questions.length; i++) {
		const q = questions[i];
		if (!q.question_text.trim()) continue; // soal kosong diabaikan saat simpan
		const filled = q.options.filter((o) => o.option_text.trim()).length;
		if (filled < 2) return `Soal ${i + 1}: isi minimal dua pilihan jawaban.`;
		const correct = q.options.find((o) => o.is_correct);
		if (!correct || !correct.option_text.trim()) {
			return `Soal ${i + 1}: jawaban yang benar tidak boleh kosong.`;
		}
	}
	return null;
};

const buildPayload = (quiz, moduleId) => {
	const validQuestions = (quiz.questions ?? []).filter((q) => q.question_text.trim() !== '');

	return {
		module_id: Number(moduleId),
		lesson_id: quiz.lesson_id ? Number(quiz.lesson_id) : null,
		title: quiz.title.trim(),
		description: quiz.description || null,
		bloom_level: quiz.bloom_level || null,
		passing_score: scoreOf(quiz),
		time_limit_minutes: quiz.time_limit_minutes ? Number(quiz.time_limit_minutes) : null,
		questions: validQuestions.map((q, idx) => ({
			question_text: q.question_text,
			bloom_level: q.bloom_level || null,
			explanation: q.explanation || null,
			order_index: idx + 1,
			options: (q.options || []).map((opt, oIdx) => ({
				option_label: opt.option_label || String.fromCharCode(65 + oIdx),
				option_text: opt.option_text || '',
				is_correct: Boolean(opt.is_correct),
				order_index: oIdx + 1,
			})),
		})),
	};
};

// ── Modal konfirmasi (pengganti window.confirm) ──────────────────────────────
const ConfirmModal = ({ state, onCancel, onConfirm }) => (
	<Modal show={Boolean(state)} onHide={onCancel} centered>
		<Modal.Header closeButton>
			<Modal.Title as="h6" className="mb-0">
				{state?.title}
			</Modal.Title>
		</Modal.Header>
		<Modal.Body>{state?.body}</Modal.Body>
		<Modal.Footer>
			<Button variant="light" onClick={onCancel}>
				Batal
			</Button>
			<Button variant={state?.variant ?? 'primary'} onClick={onConfirm}>
				{state?.confirmLabel ?? 'Ya'}
			</Button>
		</Modal.Footer>
	</Modal>
);

// ── Kartu soal (collapsible, reorder, duplikat) ──────────────────────────────
const QuestionCard = ({
	question,
	index,
	total,
	collapsed,
	onToggle,
	onChange,
	onOptionChange,
	onSetCorrect,
	onMove,
	onDuplicate,
	onRemove,
}) => {
	const preview = question.question_text.trim() || 'Belum ada pertanyaan';
	const correctLabel = question.options.find((o) => o.is_correct)?.option_label;

	return (
		<Card className="border-0 shadow-sm mb-3">
			<Card.Header className="bg-white d-flex align-items-center gap-2 py-2">
				<Button
					variant="link"
					className="p-0 text-decoration-none text-reset d-flex align-items-center gap-2 flex-grow-1 text-start"
					style={{ minWidth: 0 }}
					onClick={onToggle}
					aria-expanded={!collapsed}
				>
					{collapsed ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
					<strong className="text-nowrap">Soal {index + 1}</strong>
					{collapsed && (
						<>
							<span className="text-muted text-truncate">{preview}</span>
							{correctLabel && (
								<Badge bg="success" className="ms-auto flex-shrink-0">
									Benar: {correctLabel}
								</Badge>
							)}
						</>
					)}
				</Button>

				<div className="d-flex gap-1 flex-shrink-0">
					<Button
						variant="outline-secondary"
						size="sm"
						title="Naikkan soal"
						aria-label="Naikkan soal"
						onClick={() => onMove(-1)}
						disabled={index === 0}
					>
						<ArrowUp size={14} />
					</Button>
					<Button
						variant="outline-secondary"
						size="sm"
						title="Turunkan soal"
						aria-label="Turunkan soal"
						onClick={() => onMove(1)}
						disabled={index === total - 1}
					>
						<ArrowDown size={14} />
					</Button>
					<Button
						variant="outline-secondary"
						size="sm"
						title="Duplikat soal"
						aria-label="Duplikat soal"
						onClick={onDuplicate}
					>
						<Copy size={14} />
					</Button>
					<Button
						variant="outline-danger"
						size="sm"
						title="Hapus soal"
						aria-label="Hapus soal"
						onClick={onRemove}
						disabled={total <= 1}
					>
						<Trash2 size={14} />
					</Button>
				</div>
			</Card.Header>

			{!collapsed && (
				<Card.Body>
					<Form.Control
						as="textarea"
						rows={2}
						className="mb-3"
						placeholder="Tulis pertanyaan..."
						value={question.question_text}
						onChange={(e) => onChange({ question_text: e.target.value })}
					/>

					<Row className="align-items-end mb-1">
						<Col>
							<Form.Label className="small fw-semibold mb-1">
								Pilihan Jawaban
							</Form.Label>
						</Col>
						<Col md={4}>
							<Form.Select
								size="sm"
								aria-label="Level taksonomi Bloom soal"
								value={question.bloom_level}
								onChange={(e) => onChange({ bloom_level: e.target.value })}
							>
								<option value="">Level Bloom (opsional)</option>
								{BLOOM_LEVELS.map((b) => (
									<option key={b.value} value={b.value}>
										{b.label}
									</option>
								))}
							</Form.Select>
						</Col>
					</Row>

					{question.options.map((option, i) => {
						const isCorrect = option.is_correct === true;
						const label = option.option_label ?? String.fromCharCode(65 + i);
						return (
							<div
								key={i}
								className="rounded border p-1 mb-2"
								style={
									isCorrect
										? { borderColor: '#198754', backgroundColor: '#f0fbf4' }
										: undefined
								}
							>
								<InputGroup>
									<InputGroup.Radio
										name={`answer-${question._key}`}
										checked={isCorrect}
										onChange={() => onSetCorrect(i)}
										aria-label={`Tandai opsi ${label} sebagai jawaban benar`}
									/>
									<InputGroup.Text className="fw-semibold">
										{label}
									</InputGroup.Text>
									<Form.Control
										placeholder={`Opsi ${i + 1}`}
										value={option.option_text}
										onChange={(e) => onOptionChange(i, e.target.value)}
									/>
									{isCorrect && (
										<InputGroup.Text className="bg-success text-white border-success">
											Benar
										</InputGroup.Text>
									)}
								</InputGroup>
							</div>
						);
					})}

					<Form.Group className="mt-3">
						<Form.Label className="small">Penjelasan (Opsional)</Form.Label>
						<Form.Control
							as="textarea"
							rows={1}
							placeholder="Penjelasan jawaban benar..."
							value={question.explanation}
							onChange={(e) => onChange({ explanation: e.target.value })}
						/>
					</Form.Group>
				</Card.Body>
			)}
		</Card>
	);
};

// ── Halaman utama ────────────────────────────────────────────────────────────
const QuizEditorPage = () => {
	const { moduleId } = useParams();
	const { refreshModule } = useOutletContext() || {};

	const [loading, setLoading] = useState(true);
	const [detailLoading, setDetailLoading] = useState(false);
	const [saving, setSaving] = useState(false);
	const [lessons, setLessons] = useState([]);
	const [quizzes, setQuizzes] = useState([]);
	const [selectedQuizId, setSelectedQuizId] = useState(null);
	const [baseline, setBaseline] = useState({ id: null, snap: '' });
	const [collapsed, setCollapsed] = useState(() => new Set());
	const [confirmState, setConfirmState] = useState(null);

	// Dipakai agar kuis yang baru dibuat (POST) tidak langsung di-fetch ulang.
	const skipFetchRef = useRef(null);

	// ── Fetch kuis & lesson milik module ini ──────────────────────────────────
	useEffect(() => {
		const fetchData = async () => {
			try {
				const [quizRes, lessonRes] = await Promise.all([
					api.get('/organizer/lms/quiz', {
						params: { module_id: moduleId, per_page: 50 },
					}),
					api.get('/organizer/lms/lessons', {
						params: { module_id: moduleId, per_page: 100 },
					}),
				]);

				const fetchedQuizzes = Array.isArray(quizRes.data?.data)
					? quizRes.data.data
					: (quizRes.data?.data?.data ?? []);
				const fetchedLessons = Array.isArray(lessonRes.data?.data)
					? lessonRes.data.data
					: (lessonRes.data?.data?.data ?? []);

				setLessons(fetchedLessons);
				setQuizzes(fetchedQuizzes);
				if (fetchedQuizzes.length > 0) setSelectedQuizId(fetchedQuizzes[0].id);
			} catch (err) {
				notify(
					'error',
					'Gagal memuat',
					err?.response?.data?.message ?? 'Terjadi kesalahan.',
				);
			} finally {
				setLoading(false);
			}
		};

		fetchData();
	}, [moduleId]);

	// ── Fetch detail kuis (questions & options) saat pilihan berubah ──────────
	useEffect(() => {
		if (!selectedQuizId || isDraftId(selectedQuizId)) {
			setDetailLoading(false);
			return;
		}
		if (skipFetchRef.current === selectedQuizId) {
			skipFetchRef.current = null;
			setDetailLoading(false);
			return;
		}

		let cancelled = false;

		const fetchQuizDetail = async () => {
			try {
				setDetailLoading(true);
				const { data } = await api.get(`/organizer/lms/quiz/${selectedQuizId}`);
				if (cancelled) return;

				const detail = normalizeQuiz(data.data);
				setQuizzes((prev) =>
					prev.map((quiz) =>
						quiz.id === selectedQuizId ? { ...quiz, ...detail } : quiz,
					),
				);
				setBaseline({ id: selectedQuizId, snap: snapshotOf(detail) });
			} catch (err) {
				if (cancelled) return;
				console.error('Error fetching quiz detail:', err);
				notify('error', 'Gagal', 'Gagal memuat detail kuis.');
			} finally {
				if (!cancelled) setDetailLoading(false);
			}
		};

		fetchQuizDetail();
		return () => {
			cancelled = true;
		};
	}, [selectedQuizId]);

	// ── Computed ──────────────────────────────────────────────────────────────
	const selectedQuiz = quizzes.find((q) => q.id === selectedQuizId);
	const isDraft = isDraftId(selectedQuizId);

	const isDirty = useMemo(() => {
		if (!selectedQuiz) return false;
		if (isDraft) return true; // draft lokal belum pernah tersimpan
		return baseline.id === selectedQuizId && snapshotOf(selectedQuiz) !== baseline.snap;
	}, [selectedQuiz, isDraft, baseline, selectedQuizId]);

	// Peringatan bawaan browser saat tab ditutup / di-refresh dengan perubahan.
	useEffect(() => {
		if (!isDirty) return undefined;
		const handler = (e) => {
			e.preventDefault();
			e.returnValue = '';
		};
		window.addEventListener('beforeunload', handler);
		return () => window.removeEventListener('beforeunload', handler);
	}, [isDirty]);

	const updateQuiz = (changes) => {
		setQuizzes((prev) =>
			prev.map((quiz) =>
				quiz.id === selectedQuizId
					? { ...quiz, ...(typeof changes === 'function' ? changes(quiz) : changes) }
					: quiz,
			),
		);
	};

	// ── Guard perubahan yang belum disimpan ───────────────────────────────────
	const guardedAction = (action) => {
		if (!isDirty) {
			action();
			return;
		}
		setConfirmState({
			title: 'Perubahan belum disimpan',
			body: isDraft
				? 'Kuis baru ini belum disimpan dan akan dibuang jika Anda melanjutkan.'
				: 'Perubahan pada kuis ini akan dibuang jika Anda melanjutkan.',
			confirmLabel: 'Buang perubahan',
			variant: 'danger',
			onConfirm: action,
		});
	};

	const doSelect = (id) => {
		// Draft lain yang ditinggalkan ikut dibuang.
		setQuizzes((prev) => prev.filter((q) => !(isDraftId(q.id) && q.id !== id)));
		setCollapsed(new Set());
		setSelectedQuizId(id);
	};

	const selectQuiz = (key) => {
		const target = quizzes.find((q) => String(q.id) === String(key));
		if (!target || target.id === selectedQuizId) return;
		guardedAction(() => doSelect(target.id));
	};

	// ── Buat kuis baru: draft lokal, baru POST saat "Simpan Kuis" ─────────────
	const createQuiz = () => {
		guardedAction(() => {
			const draft = normalizeQuiz({ id: uid('draft'), title: '', description: '' });
			setQuizzes((prev) => [...prev.filter((q) => !isDraftId(q.id)), draft]);
			setCollapsed(new Set());
			setSelectedQuizId(draft.id);
		});
	};

	// ── Simpan: POST untuk draft, PUT untuk kuis yang sudah ada ───────────────
	const saveQuiz = async () => {
		if (!selectedQuiz || saving) return;

		const error = validateQuiz(selectedQuiz);
		if (error) {
			notify('error', 'Data belum lengkap', error);
			return;
		}

		const payload = buildPayload(selectedQuiz, moduleId);

		try {
			setSaving(true);

			if (isDraft) {
				const { data } = await api.post('/organizer/lms/quiz', payload);
				const base = data.data;
				const created = normalizeQuiz({
					...selectedQuiz,
					...base,
					// Jika respons tidak menyertakan relasi soal, pertahankan isian lokal.
					questions: base.questions?.length ? base.questions : selectedQuiz.questions,
				});

				skipFetchRef.current = created.id;
				setQuizzes((prev) => prev.map((q) => (q.id === selectedQuizId ? created : q)));
				setSelectedQuizId(created.id);
				setBaseline({ id: created.id, snap: snapshotOf(created) });
				notify('success', 'Berhasil', 'Kuis baru berhasil dibuat.');
			} else {
				await api.put(`/organizer/lms/quiz/${selectedQuizId}`, payload);
				setBaseline({ id: selectedQuizId, snap: snapshotOf(selectedQuiz) });
				notify('success', 'Berhasil', 'Kuis dan soal berhasil disimpan.');
			}

			if (refreshModule) refreshModule();
		} catch (err) {
			notify('error', 'Gagal', err?.response?.data?.message ?? 'Gagal menyimpan kuis.');
		} finally {
			setSaving(false);
		}
	};

	// ── Hapus kuis terpilih ───────────────────────────────────────────────────
	const performDelete = async () => {
		const id = selectedQuizId;
		const draft = isDraftId(id);

		try {
			setSaving(true);
			if (!draft) await api.delete(`/organizer/lms/quiz/${id}`);

			const remaining = quizzes.filter((q) => q.id !== id);
			setQuizzes(remaining);
			setCollapsed(new Set());
			setSelectedQuizId(remaining.length > 0 ? remaining[0].id : null);

			notify('success', 'Berhasil', draft ? 'Draft kuis dibuang.' : 'Kuis berhasil dihapus.');
			if (!draft && refreshModule) refreshModule();
		} catch (err) {
			notify('error', 'Gagal', err?.response?.data?.message ?? 'Gagal menghapus kuis.');
		} finally {
			setSaving(false);
		}
	};

	const requestDelete = () => {
		if (!selectedQuiz) return;
		setConfirmState({
			title: isDraft ? 'Buang draft kuis?' : 'Hapus kuis?',
			body: isDraft
				? 'Draft kuis ini belum disimpan dan akan dibuang.'
				: `Kuis "${selectedQuiz.title}" beserta seluruh soalnya akan dihapus permanen.`,
			confirmLabel: isDraft ? 'Buang draft' : 'Hapus kuis',
			variant: 'danger',
			onConfirm: performDelete,
		});
	};

	// ── Manipulasi soal ───────────────────────────────────────────────────────
	const updateQuestions = (fn) => updateQuiz((quiz) => ({ questions: fn(quiz.questions ?? []) }));

	const updateQuestion = (key, changes) =>
		updateQuestions((qs) => qs.map((q) => (q._key === key ? { ...q, ...changes } : q)));

	const updateOption = (key, optionIndex, value) =>
		updateQuestions((qs) =>
			qs.map((q) =>
				q._key !== key
					? q
					: {
							...q,
							options: q.options.map((opt, i) =>
								i === optionIndex ? { ...opt, option_text: value } : opt,
							),
						},
			),
		);

	const setCorrectOption = (key, optionIndex) =>
		updateQuestions((qs) =>
			qs.map((q) =>
				q._key !== key
					? q
					: {
							...q,
							options: q.options.map((opt, i) => ({
								...opt,
								is_correct: i === optionIndex,
							})),
						},
			),
		);

	const addQuestion = () => updateQuestions((qs) => [...qs, newQuestion()]);

	const removeQuestion = (key) => {
		updateQuestions((qs) => (qs.length <= 1 ? qs : qs.filter((q) => q._key !== key)));
		setCollapsed((prev) => {
			const next = new Set(prev);
			next.delete(key);
			return next;
		});
	};

	const moveQuestion = (key, direction) =>
		updateQuestions((qs) => {
			const from = qs.findIndex((q) => q._key === key);
			const to = from + direction;
			if (from < 0 || to < 0 || to >= qs.length) return qs;
			const next = [...qs];
			[next[from], next[to]] = [next[to], next[from]];
			return next;
		});

	const duplicateQuestion = (key) =>
		updateQuestions((qs) => {
			const from = qs.findIndex((q) => q._key === key);
			if (from < 0) return qs;
			const { id, ...rest } = qs[from];
			const copy = {
				...rest,
				_key: uid('q'),
				options: qs[from].options.map(({ id: optId, ...opt }) => ({ ...opt })),
			};
			const next = [...qs];
			next.splice(from + 1, 0, copy);
			return next;
		});

	const toggleCollapse = (key) =>
		setCollapsed((prev) => {
			const next = new Set(prev);
			if (next.has(key)) next.delete(key);
			else next.add(key);
			return next;
		});

	const collapseAll = () =>
		setCollapsed(new Set((selectedQuiz?.questions ?? []).map((q) => q._key)));
	const expandAll = () => setCollapsed(new Set());

	// ── Render ────────────────────────────────────────────────────────────────
	if (loading) {
		return (
			<div
				className="d-flex justify-content-center align-items-center"
				style={{ minHeight: 200 }}
			>
				<Spinner animation="border" variant="primary" />
			</div>
		);
	}

	const questions = selectedQuiz?.questions ?? [];

	return (
		<div>
			{/* Header sticky: judul + status + aksi utama */}
			<div
				className="position-sticky d-flex flex-wrap justify-content-between align-items-center gap-2 py-3 mb-3 border-bottom"
				style={{ top: 0, zIndex: 10, backgroundColor: 'var(--bs-body-bg)' }}
			>
				<div>
					<h4 className="mb-1">Manajemen Kuis</h4>
					<p className="text-muted mb-0">
						Kelola kuis dan hubungkan dengan materi pembelajaran.
					</p>
				</div>

				<div className="d-flex flex-wrap align-items-center gap-2">
					{selectedQuiz &&
						(isDirty ? (
							<Badge bg="warning" text="dark" className="fw-normal py-2 px-3">
								{isDraft
									? 'Kuis baru, belum disimpan'
									: 'Ada perubahan belum disimpan'}
							</Badge>
						) : (
							<span className="text-muted small">Semua perubahan tersimpan</span>
						))}

					<Button variant="outline-primary" onClick={createQuiz} disabled={saving}>
						<Plus size={16} className="me-2" />
						Buat Kuis Baru
					</Button>

					{selectedQuiz && (
						<Button onClick={saveQuiz} disabled={saving || !isDirty}>
							{saving ? (
								<Spinner size="sm" className="me-2" />
							) : (
								<Save size={16} className="me-2" />
							)}
							{saving ? 'Menyimpan...' : 'Simpan Kuis'}
						</Button>
					)}
				</div>
			</div>

			{quizzes.length === 0 ? (
				<div className="text-center text-muted py-5 bg-white rounded border">
					<p className="mb-2">Belum ada kuis untuk module ini.</p>
					<Button variant="primary" size="sm" onClick={createQuiz} disabled={saving}>
						<Plus size={15} className="me-1" /> Buat Kuis Pertama
					</Button>
				</div>
			) : (
				<>
					{/* Pemilih kuis: pill hanya muncul bila ada lebih dari satu kuis */}
					{quizzes.length > 1 && (
						<Nav
							variant="pills"
							className="flex-wrap gap-2 mb-3"
							activeKey={String(selectedQuizId)}
							onSelect={(key) => key && selectQuiz(key)}
						>
							{quizzes.map((quiz) => (
								<Nav.Item key={quiz.id}>
									<Nav.Link
										eventKey={String(quiz.id)}
										className="py-1 px-3 border"
										disabled={saving}
									>
										{quiz.title?.trim() || 'Kuis tanpa judul'}
										{isDraftId(quiz.id) && (
											<Badge
												bg="warning"
												text="dark"
												className="ms-2 fw-normal"
											>
												Draft
											</Badge>
										)}
									</Nav.Link>
								</Nav.Item>
							))}
						</Nav>
					)}

					{selectedQuiz &&
						(detailLoading ? (
							<div
								className="d-flex justify-content-center align-items-center"
								style={{ minHeight: 200 }}
							>
								<Spinner animation="border" variant="primary" />
							</div>
						) : (
							<>
								{/* Informasi kuis */}
								<Card className="border-0 shadow-sm mb-4">
									<Card.Body>
										<div className="d-flex justify-content-between align-items-start gap-3 mb-3">
											<div>
												<h6 className="fw-semibold mb-1">Informasi Kuis</h6>
												<div className="d-flex flex-wrap gap-3 text-muted small">
													<span>
														<FileText size={14} className="me-1" />
														{questions.length} Soal
													</span>
													<span>
														Tautan:{' '}
														{selectedQuiz.lesson
															? selectedQuiz.lesson.title
															: selectedQuiz.lesson_id
																? `Lesson ID: ${selectedQuiz.lesson_id}`
																: 'Kuis Umum Module'}
													</span>
												</div>
											</div>

											<Button
												variant="outline-danger"
												size="sm"
												onClick={requestDelete}
												disabled={saving}
											>
												<Trash2 size={14} className="me-1" />
												{isDraft ? 'Buang Draft' : 'Hapus Kuis'}
											</Button>
										</div>

										<Form.Group className="mb-3">
											<Form.Label>Nama Kuis</Form.Label>
											<Form.Control
												value={selectedQuiz.title ?? ''}
												onChange={(e) =>
													updateQuiz({ title: e.target.value })
												}
												placeholder="Masukkan nama kuis"
											/>
										</Form.Group>

										<Row>
											<Col md={6}>
												<Form.Group className="mb-3">
													<Form.Label>Deskripsi</Form.Label>
													<Form.Control
														as="textarea"
														rows={2}
														value={selectedQuiz.description ?? ''}
														onChange={(e) =>
															updateQuiz({
																description: e.target.value,
															})
														}
														placeholder="Deskripsi singkat kuis"
													/>
												</Form.Group>
											</Col>
											<Col md={3}>
												<Form.Group className="mb-3">
													<Form.Label>Passing Score (%)</Form.Label>
													<Form.Control
														type="number"
														min={0}
														max={100}
														value={selectedQuiz.passing_score ?? 70}
														onChange={(e) =>
															updateQuiz({
																passing_score: e.target.value,
															})
														}
													/>
												</Form.Group>
											</Col>
											<Col md={3}>
												<Form.Group className="mb-3">
													<Form.Label>Waktu (Menit)</Form.Label>
													<Form.Control
														type="number"
														min={1}
														value={
															selectedQuiz.time_limit_minutes ?? ''
														}
														placeholder="Opsional"
														onChange={(e) =>
															updateQuiz({
																time_limit_minutes: e.target.value,
															})
														}
													/>
												</Form.Group>
											</Col>
										</Row>

										<Row>
											<Col md={8}>
												<Form.Group className="mb-1">
													<Form.Label>Hubungkan dengan Lesson</Form.Label>
													<Form.Select
														value={selectedQuiz.lesson_id ?? ''}
														onChange={(e) =>
															updateQuiz({
																lesson_id: e.target.value
																	? Number(e.target.value)
																	: null,
															})
														}
													>
														<option value="">
															-- Kuis Umum Module (Semua Lesson) --
														</option>
														{lessons.map((lesson) => (
															<option
																key={lesson.id}
																value={lesson.id}
															>
																{lesson.title} ({lesson.type})
															</option>
														))}
													</Form.Select>
													<Form.Text className="text-muted">
														Pilih lesson spesifik jika kuis ini
														merupakan evaluasi akhir untuk suatu materi
														tertentu.
													</Form.Text>
												</Form.Group>
											</Col>
											<Col md={4}>
												<Form.Group className="mb-1">
													<Form.Label>Level Bloom Kuis</Form.Label>
													<Form.Select
														value={selectedQuiz.bloom_level ?? ''}
														onChange={(e) =>
															updateQuiz({
																bloom_level: e.target.value,
															})
														}
													>
														<option value="">Tidak ditentukan</option>
														{BLOOM_LEVELS.map((b) => (
															<option key={b.value} value={b.value}>
																{b.label}
															</option>
														))}
													</Form.Select>
												</Form.Group>
											</Col>
										</Row>
									</Card.Body>
								</Card>

								{/* Daftar pertanyaan */}
								<div className="d-flex justify-content-between align-items-end mb-3">
									<div>
										<h6 className="fw-semibold mb-1">Daftar Pertanyaan</h6>
										<p className="text-muted small mb-0">
											Pilih radio button untuk menentukan jawaban yang benar.
											Soal tanpa teks pertanyaan tidak ikut disimpan.
										</p>
									</div>
									<div className="d-flex gap-2">
										<Button
											variant="outline-secondary"
											size="sm"
											onClick={collapseAll}
										>
											Ciutkan semua
										</Button>
										<Button
											variant="outline-secondary"
											size="sm"
											onClick={expandAll}
										>
											Buka semua
										</Button>
									</div>
								</div>

								{questions.map((question, index) => (
									<QuestionCard
										key={question._key}
										question={question}
										index={index}
										total={questions.length}
										collapsed={collapsed.has(question._key)}
										onToggle={() => toggleCollapse(question._key)}
										onChange={(changes) =>
											updateQuestion(question._key, changes)
										}
										onOptionChange={(i, value) =>
											updateOption(question._key, i, value)
										}
										onSetCorrect={(i) => setCorrectOption(question._key, i)}
										onMove={(dir) => moveQuestion(question._key, dir)}
										onDuplicate={() => duplicateQuestion(question._key)}
										onRemove={() => removeQuestion(question._key)}
									/>
								))}

								<div className="mt-3 mb-4">
									<Button variant="outline-primary" onClick={addQuestion}>
										<Plus size={16} className="me-2" />
										Tambah Soal
									</Button>
								</div>
							</>
						))}
				</>
			)}

			<ConfirmModal
				state={confirmState}
				onCancel={() => setConfirmState(null)}
				onConfirm={() => {
					const action = confirmState?.onConfirm;
					setConfirmState(null);
					if (action) action();
				}}
			/>
		</div>
	);
};

export default QuizEditorPage;
