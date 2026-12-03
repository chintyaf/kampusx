import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
	TrendingUp,
	Award,
	Briefcase,
	AlertCircle,
	ArrowUpRight,
	Clock,
	Zap,
	CheckCircle2,
	Loader2,
} from 'lucide-react';
import {
	AreaChart,
	Area,
	BarChart,
	Bar,
	XAxis,
	YAxis,
	CartesianGrid,
	Tooltip,
	ResponsiveContainer,
} from 'recharts';
import api from '@/api/axios';

const AnalyticsPage = () => {
	const navigate = useNavigate();
	const [dashboard, setDashboard] = useState(null);
	const [predictions, setPredictions] = useState([]);
	const [recommendations, setRecommendations] = useState([]);
	const [isLoading, setIsLoading] = useState(true);
	const [error, setError] = useState(null);

	const fetchAnalytics = useCallback(async (signal) => {
		setIsLoading(true);
		setError(null);

		try {
			const [dashRes, predRes, recRes] = await Promise.allSettled([
				api.get('/lms/member/dashboard', { signal }),
				api.get('/lms/member/readiness-predictions', { signal }),
				api.get('/lms/member/recommendations', { signal }),
			]);

			if (signal?.aborted) return;

			if (dashRes.status === 'rejected' && predRes.status === 'rejected') {
				throw dashRes.reason || predRes.reason;
			}

			if (dashRes.status === 'fulfilled') {
				setDashboard(dashRes.value.data?.data || dashRes.value.data || null);
			}
			if (predRes.status === 'fulfilled') {
				const rawPred = predRes.value.data?.data || predRes.value.data || [];
				setPredictions(Array.isArray(rawPred) ? rawPred : []);
			}
			if (recRes.status === 'fulfilled') {
				const rawRec = recRes.value.data?.data || recRes.value.data || [];
				setRecommendations(Array.isArray(rawRec) ? rawRec : []);
			}
		} catch (err) {
			if (err.code === 'ERR_CANCELED') return;
			setError(
				err?.response?.data?.message || 'Gagal memuat data analitik pembelajaran.',
			);
		} finally {
			if (!signal?.aborted) setIsLoading(false);
		}
	}, []);

	useEffect(() => {
		const controller = new AbortController();
		fetchAnalytics(controller.signal);
		return () => controller.abort();
	}, [fetchAnalytics]);

	const latestPrediction = predictions[0] || null;
	const readinessScore =
		latestPrediction?.readiness_score ??
		dashboard?.learningReadiness?.score ??
		null;
	const readinessLevel =
		latestPrediction?.readiness_level ??
		dashboard?.learningReadiness?.level ??
		'Belum Tersedia';

	const readinessTrendData = useMemo(() => {
		if (!predictions.length) return [];
		return [...predictions]
			.reverse()
			.slice(-8)
			.map((p, idx) => ({
				week: p.predicted_at
					? new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' }).format(
							new Date(p.predicted_at),
						)
					: `Sesi ${idx + 1}`,
				score: Math.round(Number(p.readiness_score || 0)),
				target: 75,
			}));
	}, [predictions]);

	const skills = useMemo(() => {
		const rawSkills = dashboard?.skillProfile?.skills || [];
		return rawSkills.map((s) => ({
			skill: s.name || s.skill || 'Skill',
			current: Math.round(Number(s.score ?? s.level ?? 0)),
			target: 80,
		}));
	}, [dashboard]);

	const masteredSkills = useMemo(
		() => skills.filter((s) => s.current >= 70).map((s) => s.skill),
		[skills],
	);
	const gapSkills = useMemo(
		() => skills.filter((s) => s.current < 70).map((s) => s.skill),
		[skills],
	);

	const totalHours = dashboard?.userLearningProfile?.totalHours ?? 0;
	const earnedBadgesCount = (dashboard?.achievements?.badges || []).filter((b) => b.earned).length;
	const credentialsCount = (dashboard?.achievements?.credentials || []).length;
	const enrolledCount = (dashboard?.enrolledModules || []).length;
	const completedCount = (dashboard?.enrolledModules || []).filter(
		(m) => m.status === 'completed',
	).length;

	const stats = [
		{
			title: 'Total Jam Belajar',
			value: `${totalHours} Jam`,
			sub: `${completedCount} dari ${enrolledCount} modul selesai`,
			icon: Clock,
			color: 'text-blue-600 bg-blue-50 border-blue-200',
		},
		{
			title: 'Readiness Score Saat Ini',
			value: readinessScore !== null ? `${Math.round(Number(readinessScore))} / 100` : '-',
			sub: `Level: ${readinessLevel}`,
			icon: Zap,
			color: 'text-emerald-600 bg-emerald-50 border-emerald-200',
		},
		{
			title: 'Rekomendasi Modul',
			value: `${recommendations.length} Modul`,
			sub: 'Berdasarkan progres & skill',
			icon: Briefcase,
			color: 'text-purple-600 bg-purple-50 border-purple-200',
		},
		{
			title: 'Sertifikat & Badges',
			value: `${earnedBadgesCount + credentialsCount} Diraih`,
			sub: `${earnedBadgesCount} badges • ${credentialsCount} sertifikat`,
			icon: Award,
			color: 'text-amber-600 bg-amber-50 border-amber-200',
		},
	];

	if (isLoading) {
		return (
			<div className="min-h-screen bg-slate-50/70 p-6 md:p-8 flex items-center justify-center">
				<div className="flex flex-col items-center gap-3 text-slate-500">
					<Loader2 className="w-8 h-8 animate-spin text-blue-600" />
					<span className="text-sm font-medium">Memuat analitik pembelajaran...</span>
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
						<span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-700">
							Learner Intelligence
						</span>
						<span className="text-xs text-slate-500">• Metacognitive SRL &amp; Skill Matrix</span>
					</div>
					<h1 className="text-2xl font-bold text-slate-900 tracking-tight">
						Learning Analytics &amp; Skill-Matrix
					</h1>
					<p className="text-sm text-slate-500 mt-1">
						Evaluasi tren kesiapan belajar mandiri (readiness score) dan pemetaan kompetensi belajar Anda.
					</p>
				</div>
				<div className="flex items-center gap-3">
					<div className="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
						<span className="w-2 h-2 rounded-full bg-emerald-500" />
						Status Kesiapan: {readinessLevel}
					</div>
				</div>
			</div>

			{error && (
				<div className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-xl flex items-center justify-between gap-4 text-sm">
					<span>{error}</span>
					<button
						type="button"
						onClick={() => fetchAnalytics()}
						className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 transition"
					>
						Coba Lagi
					</button>
				</div>
			)}

			{/* Stats Grid */}
			<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
				{stats.map((s, idx) => {
					const Icon = s.icon;
					return (
						<div
							key={idx}
							className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md transition"
						>
							<div className="flex items-center justify-between mb-3">
								<span className="text-xs font-medium text-slate-500">{s.title}</span>
								<div className={`p-2.5 rounded-xl border ${s.color}`}>
									<Icon className="w-5 h-5" />
								</div>
							</div>
							<div className="text-2xl font-bold text-slate-900">{s.value}</div>
							<div className="text-xs text-slate-500 mt-1 font-medium">{s.sub}</div>
						</div>
					);
				})}
			</div>

			{/* Middle Row: Readiness Trend Graph & Skill Panel */}
			<div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
				{/* Readiness Trend (7 cols) */}
				<div className="lg:col-span-7 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
					<div className="flex items-center justify-between">
						<div>
							<h2 className="text-base font-bold text-slate-900">
								Tren Kesiapan Belajar Mandiri (SRL Readiness Score)
							</h2>
							<p className="text-xs text-slate-500">
								Riwayat skor kesiapan belajar dari sesi evaluasi Anda.
							</p>
						</div>
						<span className="text-xs font-semibold text-slate-400">Target: 75%</span>
					</div>

					{readinessTrendData.length === 0 ? (
						<div className="h-64 flex flex-col items-center justify-center text-center text-slate-400 text-xs border border-dashed border-slate-200 rounded-xl p-6">
							<TrendingUp className="w-8 h-8 mb-2 text-slate-300" />
							<p className="font-semibold text-slate-600 mb-1">Belum ada data prediksi kesiapan</p>
							<p>Selesaikan modul dan refleksi SRL untuk melihat grafik perkembangan Anda.</p>
						</div>
					) : (
						<div className="h-64 w-full pt-4">
							<ResponsiveContainer width="100%" height="100%">
								<AreaChart
									data={readinessTrendData}
									margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
								>
									<defs>
										<linearGradient id="scoreGrad" x1="0" y1="0" x2="0" y2="1">
											<stop offset="5%" stopColor="#2563eb" stopOpacity={0.25} />
											<stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
										</linearGradient>
									</defs>
									<CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
									<XAxis dataKey="week" stroke="#94a3b8" fontSize={12} />
									<YAxis stroke="#94a3b8" fontSize={12} domain={[0, 100]} />
									<Tooltip
										contentStyle={{
											backgroundColor: '#0f172a',
											borderRadius: '12px',
											border: 'none',
											color: '#fff',
											fontSize: '12px',
										}}
									/>
									<Area
										type="monotone"
										dataKey="score"
										stroke="#2563eb"
										strokeWidth={3}
										fillOpacity={1}
										fill="url(#scoreGrad)"
										name="Skor Kamu"
									/>
									<Area
										type="monotone"
										dataKey="target"
										stroke="#94a3b8"
										strokeDasharray="4 4"
										strokeWidth={1.5}
										fill="transparent"
										name="Target Threshold"
									/>
								</AreaChart>
							</ResponsiveContainer>
						</div>
					)}
				</div>

				{/* Skill Summary Panel (5 cols) */}
				<div className="lg:col-span-5 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-4 flex flex-col justify-between">
					<div>
						<div className="flex items-center justify-between pb-3 border-b border-slate-100">
							<div className="flex items-center gap-2">
								<Briefcase className="w-4 h-4 text-purple-600" />
								<h2 className="text-base font-bold text-slate-900">Ringkasan Kompetensi</h2>
							</div>
							<span className="text-xs font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded">
								{skills.length} Skills
							</span>
						</div>

						<div className="mt-3 space-y-3">
							<div className="space-y-2 pt-2">
								<div className="text-xs font-semibold text-slate-700">
									Skill yang Dikuasai (≥ 70%):
								</div>
								{masteredSkills.length === 0 ? (
									<p className="text-xs text-slate-400">Belum ada skill dengan skor ≥ 70%.</p>
								) : (
									<div className="flex flex-wrap gap-1.5">
										{masteredSkills.map((tag) => (
											<span
												key={tag}
												className="px-2.5 py-1 text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg flex items-center gap-1"
											>
												<CheckCircle2 className="w-3 h-3 text-emerald-500" />
												{tag}
											</span>
										))}
									</div>
								)}
							</div>

							<div className="space-y-2 pt-2">
								<div className="text-xs font-semibold text-slate-700">
									Skill yang Perlu Ditingkatkan (&lt; 70%):
								</div>
								{gapSkills.length === 0 ? (
									<p className="text-xs text-slate-400">Tidak ada skill gap terdeteksi saat ini.</p>
								) : (
									<div className="flex flex-wrap gap-1.5">
										{gapSkills.map((tag) => (
											<span
												key={tag}
												className="px-2.5 py-1 text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 rounded-lg flex items-center gap-1"
											>
												<AlertCircle className="w-3 h-3 text-rose-500" />
												{tag}
											</span>
										))}
									</div>
								)}
							</div>
						</div>
					</div>

					<button
						type="button"
						onClick={() => navigate('/explore-microlearning')}
						className="w-full py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-semibold text-xs transition flex items-center justify-center gap-1.5 mt-4"
					>
						Lihat Rekomendasi Modul Remedial
						<ArrowUpRight className="w-3.5 h-3.5" />
					</button>
				</div>
			</div>

			{/* Bottom Section: Skill Gap Analysis Bar Chart */}
			<div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
				<div className="flex items-center justify-between">
					<div>
						<h2 className="text-base font-bold text-slate-900">
							Analisis Kesenjangan Keterampilan (Skill Gap)
						</h2>
						<p className="text-xs text-slate-500">
							Perbandingan antara tingkat keahlian saat ini vs target kompetensi.
						</p>
					</div>
					<div className="flex items-center gap-4 text-xs font-semibold">
						<span className="flex items-center gap-1.5 text-blue-600">
							<span className="w-3 h-3 bg-blue-600 rounded" /> Level Kamu
						</span>
						<span className="flex items-center gap-1.5 text-slate-400">
							<span className="w-3 h-3 bg-slate-300 rounded" /> Target
						</span>
					</div>
				</div>

				{skills.length === 0 ? (
					<div className="h-56 flex flex-col items-center justify-center text-center text-slate-400 text-xs border border-dashed border-slate-200 rounded-xl p-6">
						Belum ada data skill yang tercatat. Selesaikan modul untuk membangun profil skill Anda.
					</div>
				) : (
					<div className="h-64 w-full pt-4">
						<ResponsiveContainer width="100%" height="100%">
							<BarChart
								data={skills}
								margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
							>
								<CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
								<XAxis dataKey="skill" stroke="#94a3b8" fontSize={12} />
								<YAxis stroke="#94a3b8" fontSize={12} domain={[0, 100]} />
								<Tooltip
									contentStyle={{
										backgroundColor: '#0f172a',
										borderRadius: '12px',
										border: 'none',
										color: '#fff',
										fontSize: '12px',
									}}
								/>
								<Bar dataKey="current" fill="#2563eb" radius={[6, 6, 0, 0]} name="Level Kamu" />
								<Bar dataKey="target" fill="#cbd5e1" radius={[6, 6, 0, 0]} name="Target" />
							</BarChart>
						</ResponsiveContainer>
					</div>
				)}
			</div>
		</div>
	);
};

export default AnalyticsPage;
