import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
	Award,
	ShieldCheck,
	CheckCircle,
	Clock,
	AlertCircle,
	Copy,
	Check,
	FileCode,
	Download,
	Coins,
	X,
	Eye,
	Flame,
	Zap,
	RefreshCw,
	Trophy,
	Loader2,
} from 'lucide-react';
import api from '@/api/axios';

const formatDate = (isoString) => {
	if (!isoString) return '-';
	const date = new Date(isoString);
	if (Number.isNaN(date.getTime())) return '-';
	return new Intl.DateTimeFormat('id-ID', {
		day: 'numeric',
		month: 'short',
		year: 'numeric',
	}).format(date);
};

const renderBadgeIcon = (icon) => {
	if (!icon) return <Award className="w-6 h-6 text-amber-600" />;
	if (typeof icon === 'string' && (icon.startsWith('http') || icon.startsWith('/'))) {
		return <img src={icon} alt="Badge icon" className="w-8 h-8 object-contain" />;
	}
	const normalized = String(icon).toLowerCase().trim();
	if (normalized === 'flame') return <Flame className="w-6 h-6 text-orange-500" />;
	if (normalized === 'zap') return <Zap className="w-6 h-6 text-amber-500" />;
	if (normalized === 'refresh') return <RefreshCw className="w-6 h-6 text-blue-600" />;
	if (normalized === 'award') return <Award className="w-6 h-6 text-amber-600" />;
	if (normalized === 'trophy') return <Trophy className="w-6 h-6 text-amber-600" />;
	return <span>{icon}</span>;
};

const CERTIFICATE_STATUS_META = {
	issued: {
		label: 'Terbit / Terverifikasi',
		className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
		Icon: CheckCircle,
	},
	pending: {
		label: 'Sedang Diproses',
		className: 'bg-amber-50 text-amber-700 border-amber-200',
		Icon: Clock,
	},
	failed: {
		label: 'Gagal Diterbitkan',
		className: 'bg-rose-50 text-rose-700 border-rose-200',
		Icon: AlertCircle,
	},
	revoked: {
		label: 'Dicabut',
		className: 'bg-slate-100 text-slate-600 border-slate-300',
		Icon: AlertCircle,
	},
};

const BadgeCertificatePage = () => {
	const navigate = useNavigate();
	const [badges, setBadges] = useState([]);
	const [certificates, setCertificates] = useState([]);
	const [isLoading, setIsLoading] = useState(true);
	const [error, setError] = useState(null);
	const [selectedCert, setSelectedCert] = useState(null);
	const [copied, setCopied] = useState(false);

	const fetchAchievements = useCallback(async (signal) => {
		setIsLoading(true);
		setError(null);
		try {
			const { data } = await api.get('/lms/member/achievements', { signal });
			const payload = data?.data || {};
			setBadges(Array.isArray(payload.badges) ? payload.badges : []);
			setCertificates(Array.isArray(payload.certificates) ? payload.certificates : []);
		} catch (err) {
			if (err.code === 'ERR_CANCELED') return;
			setError(
				err?.response?.data?.message || 'Gagal memuat data badge dan sertifikat.',
			);
		} finally {
			if (!signal?.aborted) setIsLoading(false);
		}
	}, []);

	useEffect(() => {
		const controller = new AbortController();
		fetchAchievements(controller.signal);
		return () => controller.abort();
	}, [fetchAchievements]);

	const handleCopy = (text) => {
		navigator.clipboard.writeText(text);
		setCopied(true);
		setTimeout(() => setCopied(false), 2000);
	};

	if (isLoading) {
		return (
			<div className="min-h-screen bg-slate-50/70 p-6 md:p-8 flex items-center justify-center">
				<div className="flex flex-col items-center gap-3 text-slate-500">
					<Loader2 className="w-8 h-8 animate-spin text-blue-600" />
					<span className="text-sm font-medium">Memuat badges &amp; sertifikat...</span>
				</div>
			</div>
		);
	}

	return (
		<div className="min-h-screen bg-slate-50/70 p-6 md:p-8 space-y-8">
			{/* Top Header */}
			<div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
				<div>
					<div className="flex items-center gap-2 mb-1">
						<span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">
							Learner Portfolio
						</span>
						<span className="text-xs text-slate-500">• LMS Credentials</span>
					</div>
					<h1 className="text-2xl font-bold text-slate-900 tracking-tight">
						Badges &amp; Sertifikat
					</h1>
					<p className="text-sm text-slate-500 mt-1">
						Koleksi pencapaian lencana belajar dan sertifikat kelulusan learning path Anda.
					</p>
				</div>
				<div className="flex items-center gap-2">
					<div className="px-3.5 py-2 rounded-xl bg-purple-50 border border-purple-200 text-purple-700 text-xs font-semibold flex items-center gap-2">
						<Coins className="w-4 h-4 text-purple-600" />
						{badges.length} Badges • {certificates.length} Sertifikat
					</div>
				</div>
			</div>

			{error && (
				<div className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-xl flex items-center justify-between gap-4 text-sm">
					<span>{error}</span>
					<button
						onClick={() => fetchAchievements()}
						className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 transition"
					>
						Coba Lagi
					</button>
				</div>
			)}

			{/* SECTION 1: BADGES GRID */}
			<div className="space-y-4">
				<div className="flex items-center justify-between">
					<div>
						<h2 className="text-lg font-bold text-slate-900">
							Digital Badges ({badges.length})
						</h2>
						<p className="text-xs text-slate-500">
							Lencana pencapaian kompetensi yang telah Anda peroleh.
						</p>
					</div>
				</div>

				{badges.length === 0 ? (
					<div className="bg-white p-8 rounded-2xl border border-slate-200/80 text-center space-y-2">
						<Award className="w-10 h-10 text-slate-300 mx-auto" />
						<p className="text-sm font-semibold text-slate-700">Belum ada badge</p>
						<p className="text-xs text-slate-500">
							Selesaikan lesson, kuis, dan modul untuk mengumpulkan badge pencapaian.
						</p>
					</div>
				) : (
					<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
						{badges.map((b) => (
							<div
								key={b.id}
								className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md transition flex flex-col justify-between space-y-3"
							>
								<div>
									<div className="flex items-center justify-between mb-3">
										<div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-2xl">
											{renderBadgeIcon(b.icon)}
										</div>
										<span className="text-[10px] font-bold px-2 py-0.5 bg-blue-50 text-blue-700 rounded-full font-mono">
											{b.badge_code}
										</span>
									</div>
									<h3 className="font-bold text-slate-900 text-sm">{b.name}</h3>
									{b.description && (
										<p className="text-xs text-slate-500 mt-1 line-clamp-3 leading-relaxed">
											{b.description}
										</p>
									)}
								</div>

								<div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
									<span>Diperoleh</span>
									<span>{formatDate(b.awarded_at)}</span>
								</div>
							</div>
						))}
					</div>
				)}
			</div>

			{/* SECTION 2: CERTIFICATES LIST */}
			<div className="space-y-4">
				<div>
					<h2 className="text-lg font-bold text-slate-900">
						Sertifikat Kelulusan ({certificates.length})
					</h2>
					<p className="text-xs text-slate-500">
						Sertifikat penyelesaian learning path yang tercatat pada akun Anda.
					</p>
				</div>

				{certificates.length === 0 ? (
					<div className="bg-white p-8 rounded-2xl border border-slate-200/80 text-center space-y-2">
						<ShieldCheck className="w-10 h-10 text-slate-300 mx-auto" />
						<p className="text-sm font-semibold text-slate-700">Belum ada sertifikat</p>
						<p className="text-xs text-slate-500">
							Selesaikan seluruh modul dalam sebuah learning path untuk mendapatkan sertifikat.
						</p>
					</div>
				) : (
					<div className="space-y-4">
						{certificates.map((cert) => {
							const statusMeta =
								CERTIFICATE_STATUS_META[cert.status] ||
								CERTIFICATE_STATUS_META.pending;
							const StatusIcon = statusMeta.Icon;
							const pathTarget = cert.learning_path_slug || cert.learning_path_id;

							return (
								<div
									key={cert.id}
									className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-6 hover:shadow-md transition"
								>
									<div className="space-y-2">
										<div className="flex flex-wrap items-center gap-2">
											<span
												className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${statusMeta.className}`}
											>
												<StatusIcon className="w-3.5 h-3.5" />
												{statusMeta.label}
											</span>
											<span className="text-xs font-mono text-slate-400">
												No: {cert.certificate_number}
											</span>
											{cert.external_credential_id && (
												<span className="text-xs font-mono text-purple-600">
													• Credential: {cert.external_credential_id}
												</span>
											)}
										</div>
										<h3 className="text-base font-bold text-slate-900">
											{cert.title || 'Sertifikat Learning Path'}
										</h3>
										{cert.description && (
											<p className="text-xs text-slate-500 max-w-2xl">
												{cert.description}
											</p>
										)}
										<div className="text-xs text-slate-500">
											{cert.issued_at
												? `Diterbitkan pada ${formatDate(cert.issued_at)}`
												: 'Menunggu penerbitan'}
											{cert.score !== null && cert.score !== undefined
												? ` • Skor Akhir: ${cert.score}`
												: ''}
										</div>
									</div>

									<div className="flex flex-wrap items-center gap-2">
										{cert.external_response && (
											<button
												onClick={() => setSelectedCert(cert)}
												className="px-4 py-2 text-xs font-semibold rounded-xl bg-purple-50 text-purple-700 border border-purple-200 hover:bg-purple-100 transition flex items-center gap-1.5"
											>
												<FileCode className="w-3.5 h-3.5" />
												Detail Kredensial
											</button>
										)}
										{cert.file_path && (
											<a
												href={cert.file_path}
												target="_blank"
												rel="noopener noreferrer"
												className="px-4 py-2 text-xs font-semibold rounded-xl bg-slate-100 text-slate-700 border border-slate-200 hover:bg-slate-200 transition flex items-center gap-1.5 text-decoration-none"
											>
												<Download className="w-3.5 h-3.5" />
												Unduh File
											</a>
										)}
										{pathTarget && (
											<button
												onClick={() =>
													navigate(
														`/learner/learning-paths/${pathTarget}/certificate`,
													)
												}
												className="px-4 py-2 text-xs font-semibold rounded-xl bg-blue-600 text-white hover:bg-blue-700 transition flex items-center gap-1.5 shadow-xs"
											>
												<Eye className="w-3.5 h-3.5" />
												Buka &amp; Cetak Sertifikat
											</button>
										)}
									</div>
								</div>
							);
						})}
					</div>
				)}
			</div>

			{/* MODAL: EXTERNAL CREDENTIAL RESPONSE JSON VIEWER */}
			{selectedCert && (
				<div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
					<div className="bg-slate-900 rounded-2xl max-w-xl w-full p-6 text-white shadow-2xl border border-slate-700 space-y-4">
						<div className="flex items-center justify-between pb-3 border-b border-slate-800">
							<div className="flex items-center gap-2">
								<ShieldCheck className="w-5 h-5 text-emerald-400" />
								<div>
									<h3 className="font-bold text-sm">Detail Kredensial Sertifikat</h3>
									<p className="text-[11px] text-slate-400">
										{selectedCert.certificate_number}
									</p>
								</div>
							</div>
							<button
								onClick={() => setSelectedCert(null)}
								className="text-slate-400 hover:text-white p-1 rounded-lg"
							>
								<X className="w-5 h-5" />
							</button>
						</div>

						{selectedCert.external_credential_id && (
							<div className="space-y-1.5 text-xs text-slate-300">
								<div className="flex justify-between gap-3">
									<span className="text-slate-400">External Credential ID:</span>
									<span className="font-mono text-emerald-400 truncate">
										{selectedCert.external_credential_id}
									</span>
								</div>
							</div>
						)}

						<div className="relative bg-slate-950 p-4 rounded-xl border border-slate-800 font-mono text-xs overflow-x-auto max-h-64">
							<button
								onClick={() =>
									handleCopy(
										JSON.stringify(selectedCert.external_response, null, 2),
									)
								}
								className="absolute right-3 top-3 px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-[11px] flex items-center gap-1 transition"
							>
								{copied ? (
									<Check className="w-3 h-3 text-emerald-400" />
								) : (
									<Copy className="w-3 h-3" />
								)}
								{copied ? 'Tersalin' : 'Salin JSON'}
							</button>
							<pre className="text-emerald-400">
								{JSON.stringify(selectedCert.external_response, null, 2)}
							</pre>
						</div>

						<div className="flex items-center justify-end pt-2 text-xs">
							<button
								onClick={() => setSelectedCert(null)}
								className="px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-xl text-white font-semibold transition"
							>
								Tutup
							</button>
						</div>
					</div>
				</div>
			)}
		</div>
	);
};

export default BadgeCertificatePage;
