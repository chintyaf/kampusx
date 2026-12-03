import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
	User,
	Bell,
	Save,
	Check,
	Tag,
	Camera,
	CheckCircle2,
	Loader2,
} from 'lucide-react';
import api from '@/api/axios';

const SRL_PREFS_STORAGE_KEY = 'kampusx_lms_srl_prefs';

const DEFAULT_SRL_PREFS = {
	dailyReminder: true,
	reminderTime: '19:30',
	weeklyDigest: true,
	srlNudges: true,
};

const getInitials = (name = '') => {
	const parts = String(name).trim().split(/\s+/).filter(Boolean);
	if (parts.length === 0) return 'LX';
	if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
	return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
};

const SettingsPage = () => {
	const fileInputRef = useRef(null);

	const [fullName, setFullName] = useState('');
	const [phone, setPhone] = useState('');
	const [email, setEmail] = useState('');
	const [avatarPreview, setAvatarPreview] = useState(null);
	const [avatarFile, setAvatarFile] = useState(null);
	const [categories, setCategories] = useState([]);
	const [selectedCategoryIds, setSelectedCategoryIds] = useState([]);

	const [dailyReminder, setDailyReminder] = useState(DEFAULT_SRL_PREFS.dailyReminder);
	const [reminderTime, setReminderTime] = useState(DEFAULT_SRL_PREFS.reminderTime);
	const [weeklyDigest, setWeeklyDigest] = useState(DEFAULT_SRL_PREFS.weeklyDigest);
	const [srlNudges, setSrlNudges] = useState(DEFAULT_SRL_PREFS.srlNudges);

	const [isLoading, setIsLoading] = useState(true);
	const [isSaving, setIsSaving] = useState(false);
	const [isSaved, setIsSaved] = useState(false);
	const [error, setError] = useState(null);

	const fetchSettings = useCallback(async (signal) => {
		setIsLoading(true);
		setError(null);

		try {
			const storedPrefs = localStorage.getItem(SRL_PREFS_STORAGE_KEY);
			if (storedPrefs) {
				try {
					const parsed = JSON.parse(storedPrefs);
					if (parsed.dailyReminder !== undefined) setDailyReminder(Boolean(parsed.dailyReminder));
					if (parsed.reminderTime) setReminderTime(parsed.reminderTime);
					if (parsed.weeklyDigest !== undefined) setWeeklyDigest(Boolean(parsed.weeklyDigest));
					if (parsed.srlNudges !== undefined) setSrlNudges(Boolean(parsed.srlNudges));
				} catch {
					// Abaikan JSON corrupt di localStorage
				}
			}

			const [profileRes, catRes] = await Promise.allSettled([
				api.get('/user/settings', { signal }),
				api.get('/categories', { signal }),
			]);

			if (signal?.aborted) return;

			if (profileRes.status === 'rejected') {
				throw profileRes.reason;
			}

			const userData = profileRes.value.data?.data || {};
			setFullName(userData.name || '');
			setPhone(userData.phone || '');
			setEmail(userData.email || '');
			if (userData.avatar_url || userData.avatar_path) {
				setAvatarPreview(userData.avatar_url || `/storage/${userData.avatar_path}`);
			}
			setSelectedCategoryIds(
				Array.isArray(userData.categories)
					? userData.categories.map((c) => c.id)
					: [],
			);

			const serverPrefs = userData.notification_preferences;
			if (serverPrefs && typeof serverPrefs === 'object') {
				if (serverPrefs.dailyReminder !== undefined) setDailyReminder(Boolean(serverPrefs.dailyReminder));
				if (serverPrefs.reminderTime) setReminderTime(serverPrefs.reminderTime);
				if (serverPrefs.weeklyDigest !== undefined) setWeeklyDigest(Boolean(serverPrefs.weeklyDigest));
				if (serverPrefs.srlNudges !== undefined) setSrlNudges(Boolean(serverPrefs.srlNudges));
			}

			if (catRes.status === 'fulfilled') {
				const rawCats = catRes.value.data?.data || catRes.value.data || [];
				setCategories(Array.isArray(rawCats) ? rawCats : []);
			}
		} catch (err) {
			if (err.code === 'ERR_CANCELED') return;
			setError(err?.response?.data?.message || 'Gagal memuat pengaturan akun.');
		} finally {
			if (!signal?.aborted) setIsLoading(false);
		}
	}, []);

	useEffect(() => {
		const controller = new AbortController();
		fetchSettings(controller.signal);
		return () => controller.abort();
	}, [fetchSettings]);

	const toggleCategory = (catId) => {
		setSelectedCategoryIds((prev) =>
			prev.includes(catId) ? prev.filter((id) => id !== catId) : [...prev, catId],
		);
	};

	const handleAvatarChange = (e) => {
		const file = e.target.files?.[0];
		if (!file) return;
		setAvatarFile(file);
		setAvatarPreview(URL.createObjectURL(file));
	};

	const handleSave = async (e) => {
		e.preventDefault();
		if (isSaving) return;

		setIsSaving(true);
		setIsSaved(false);
		setError(null);

		try {
			const prefsPayload = { dailyReminder, reminderTime, weeklyDigest, srlNudges };

			const formData = new FormData();
			formData.append('name', fullName.trim());
			formData.append('phone', phone.trim());
			formData.append('category_ids', JSON.stringify(selectedCategoryIds));
			formData.append('notification_preferences', JSON.stringify(prefsPayload));
			if (avatarFile) {
				formData.append('avatar', avatarFile);
			}

			const { data } = await api.post('/user/settings', formData, {
				headers: { 'Content-Type': 'multipart/form-data' },
			});

			const updatedUser = data?.data;
			if (updatedUser?.avatar_url || updatedUser?.avatar_path) {
				setAvatarPreview(updatedUser.avatar_url || `/storage/${updatedUser.avatar_path}`);
			}
			setAvatarFile(null);

			localStorage.setItem(
				SRL_PREFS_STORAGE_KEY,
				JSON.stringify({ dailyReminder, reminderTime, weeklyDigest, srlNudges }),
			);

			setIsSaved(true);
			setTimeout(() => setIsSaved(false), 3000);
		} catch (err) {
			setError(
				err?.response?.data?.message || 'Gagal menyimpan pengaturan. Periksa input Anda.',
			);
		} finally {
			setIsSaving(false);
		}
	};

	if (isLoading) {
		return (
			<div className="min-h-screen bg-slate-50/70 p-6 md:p-8 flex items-center justify-center">
				<div className="flex flex-col items-center gap-3 text-slate-500">
					<Loader2 className="w-8 h-8 animate-spin text-blue-600" />
					<span className="text-sm font-medium">Memuat pengaturan...</span>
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
						<span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
							Learner Preferences
						</span>
						<span className="text-xs text-slate-500">• Profile &amp; Personalization</span>
					</div>
					<h1 className="text-2xl font-bold text-slate-900 tracking-tight">
						Pengaturan &amp; Minat Belajar
					</h1>
					<p className="text-sm text-slate-500 mt-1">
						Sesuaikan profil learner, preferensi notifikasi ritme belajar mandiri (SRL), dan topik minat.
					</p>
				</div>
				{isSaved && (
					<div className="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold flex items-center gap-1.5">
						<CheckCircle2 className="w-4 h-4 text-emerald-600" />
						Perubahan berhasil disimpan!
					</div>
				)}
			</div>

			{error && (
				<div className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-xl flex items-center justify-between gap-4 text-sm">
					<span>{error}</span>
					<button
						type="button"
						onClick={() => setError(null)}
						className="text-xs font-semibold underline"
					>
						Tutup
					</button>
				</div>
			)}

			<form onSubmit={handleSave} className="space-y-8">
				<div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
					{/* Left Column: Profile & Interests (7 cols) */}
					<div className="lg:col-span-7 space-y-6">
						{/* Profile Card */}
						<div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-5">
							<div className="flex items-center gap-2 pb-3 border-b border-slate-100">
								<User className="w-5 h-5 text-blue-600" />
								<h2 className="text-base font-bold text-slate-900">Profil Pembelajar</h2>
							</div>

							<div className="flex items-center gap-4">
								<div className="relative">
									{avatarPreview ? (
										<img
											src={avatarPreview}
											alt={fullName}
											className="w-16 h-16 rounded-2xl object-cover shadow-md border border-slate-200"
										/>
									) : (
										<div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white font-bold text-xl flex items-center justify-center shadow-md">
											{getInitials(fullName)}
										</div>
									)}
									<input
										ref={fileInputRef}
										type="file"
										accept="image/*"
										onChange={handleAvatarChange}
										className="hidden"
									/>
									<button
										type="button"
										onClick={() => fileInputRef.current?.click()}
										title="Ganti foto profil"
										className="absolute -bottom-1 -right-1 p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-blue-600 shadow-xs"
									>
										<Camera className="w-3.5 h-3.5" />
									</button>
								</div>
								<div>
									<h3 className="font-bold text-slate-900 text-sm">
										{fullName || 'Learner KampusX'}
									</h3>
									<p className="text-xs text-slate-500 mt-0.5">{email}</p>
								</div>
							</div>

							<div className="space-y-4 pt-2">
								<div>
									<label className="text-xs font-semibold text-slate-700 block mb-1.5">
										Nama Lengkap
									</label>
									<input
										type="text"
										value={fullName}
										onChange={(e) => setFullName(e.target.value)}
										className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
										required
									/>
								</div>

								<div>
									<label className="text-xs font-semibold text-slate-700 block mb-1.5">
										Nomor Telepon
									</label>
									<input
										type="text"
										value={phone}
										onChange={(e) => setPhone(e.target.value)}
										placeholder="Contoh: 08123456789"
										className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
									/>
								</div>

								<div>
									<label className="text-xs font-semibold text-slate-700 block mb-1.5">
										Email Terdaftar
									</label>
									<input
										type="email"
										value={email}
										disabled
										className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-slate-50 text-slate-500 cursor-not-allowed"
									/>
								</div>
							</div>
						</div>

						{/* Interest Selection Card */}
						<div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
							<div className="flex items-center gap-2 pb-3 border-b border-slate-100">
								<Tag className="w-5 h-5 text-purple-600" />
								<div>
									<h2 className="text-base font-bold text-slate-900">Peminatan Topik Belajar</h2>
									<p className="text-xs text-slate-500">
										Mempengaruhi kurasi rekomendasi modul belajar Anda.
									</p>
								</div>
							</div>

							{categories.length === 0 ? (
								<p className="text-xs text-slate-400">Kategori topik belum tersedia.</p>
							) : (
								<div className="flex flex-wrap gap-2 pt-2">
									{categories.map((cat) => {
										const isSelected = selectedCategoryIds.includes(cat.id);
										return (
											<button
												key={cat.id}
												type="button"
												onClick={() => toggleCategory(cat.id)}
												className={`px-3 py-2 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 ${
													isSelected
														? 'bg-purple-600 text-white shadow-xs'
														: 'bg-slate-100 text-slate-600 hover:bg-slate-200'
												}`}
											>
												{isSelected && <Check className="w-3.5 h-3.5" />}
												{cat.name}
											</button>
										);
									})}
								</div>
							)}
						</div>
					</div>

					{/* Right Column: Account Settings & SRL Reminders (5 cols) */}
					<div className="lg:col-span-5 space-y-6">
						<div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-5">
							<div className="flex items-center gap-2 pb-3 border-b border-slate-100">
								<Bell className="w-5 h-5 text-amber-600" />
								<h2 className="text-base font-bold text-slate-900">Ritme &amp; Notifikasi SRL</h2>
							</div>

							<div className="space-y-4">
								<label className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer transition">
									<input
										type="checkbox"
										checked={dailyReminder}
										onChange={(e) => setDailyReminder(e.target.checked)}
										className="w-4 h-4 mt-0.5 rounded text-blue-600 focus:ring-blue-500"
									/>
									<div>
										<div className="text-xs font-bold text-slate-900">Pengingat Belajar Harian</div>
										<div className="text-[11px] text-slate-500">
											Kirim reminder untuk menjaga learning streak kamu.
										</div>
									</div>
								</label>

								{dailyReminder && (
									<div className="pl-7">
										<label className="text-xs font-semibold text-slate-700 block mb-1">
											Waktu Pengingat:
										</label>
										<input
											type="time"
											value={reminderTime}
											onChange={(e) => setReminderTime(e.target.value)}
											className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
										/>
									</div>
								)}

								<label className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer transition">
									<input
										type="checkbox"
										checked={srlNudges}
										onChange={(e) => setSrlNudges(e.target.checked)}
										className="w-4 h-4 mt-0.5 rounded text-blue-600 focus:ring-blue-500"
									/>
									<div>
										<div className="text-xs font-bold text-slate-900">
											SRL Metacognitive Prompts
										</div>
										<div className="text-[11px] text-slate-500">
											Tampilkan interseptor goal setting &amp; refleksi otomatis.
										</div>
									</div>
								</label>

								<label className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer transition">
									<input
										type="checkbox"
										checked={weeklyDigest}
										onChange={(e) => setWeeklyDigest(e.target.checked)}
										className="w-4 h-4 mt-0.5 rounded text-blue-600 focus:ring-blue-500"
									/>
									<div>
										<div className="text-xs font-bold text-slate-900">Laporan Mingguan via Email</div>
										<div className="text-[11px] text-slate-500">
											Ringkasan readiness score dan skill-matrix terbaru.
										</div>
									</div>
								</label>
							</div>

							<div className="pt-3 border-t border-slate-100">
								<button
									type="submit"
									disabled={isSaving}
									className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-semibold text-sm hover:bg-blue-700 disabled:opacity-60 transition flex items-center justify-center gap-2 shadow-sm"
								>
									{isSaving ? (
										<Loader2 className="w-4 h-4 animate-spin" />
									) : (
										<Save className="w-4 h-4" />
									)}
									{isSaving ? 'Menyimpan...' : 'Simpan Pengaturan'}
								</button>
							</div>
						</div>
					</div>
				</div>
			</form>
		</div>
	);
};

export default SettingsPage;
