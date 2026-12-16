// =====================================================
// SATU MEJA — script.js
// -----------------------------------------------------
// File ini dipakai oleh SEMUA halaman.
// Setiap bagian hanya berjalan kalau elemen milik
// halaman tersebut ada (misalnya #restaurant-list
// hanya ada di dashboard.html).
//
// Isi file (urutan dari atas ke bawah):
//  1. Pengaturan
//  2. Helper umum
//  3. Identitas & hak akses (Ella / Arka / Tamu)
//  4. Navigasi (tombol-tombol onclick)
//  5. Landing page (pilih user)
//  6. Login & lupa password
//  7. Reset password
//  8. Data restoran & review (ambil dari Supabase)
//  9. Foto (kompres, upload, hapus)
// 10. Dashboard
// 11. Detail restoran
// 12. Lightbox foto
// 13. Tambah / edit restoran
// 14. Tambah / edit review
// 15. Menjalankan halaman yang sedang dibuka
// =====================================================

console.log("SCRIPT.JS BERHASIL JALAN");


// =====================================================
// 1. PENGATURAN
// =====================================================

// Satu-satunya yang boleh tambah/edit/hapus restoran
const OWNER_NAME = "Ella";

// Yang boleh menulis review
const MEMBER_NAMES = ["Ella", "Arka"];

// Email akun Supabase masing-masing
const USER_EMAILS = {
    Ella: "elfishasatya@gmail.com",
    Arka: "naufalkenz@gmail.com"
};

// Nama bucket di Supabase Storage
const REVIEW_PHOTO_BUCKET = "review-photos";
const RESTAURANT_PHOTO_BUCKET = "restaurant-photos";

const MAX_REVIEW_PHOTOS = 5;

// Gambar cadangan kalau restoran belum punya foto
const PLACEHOLDER_IMAGE =
    "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4";

// Little Notes di dashboard — berganti setiap halaman dibuka.
// Boleh ditambah, dihapus, atau diganti kalimatnya sesukamu.
const LITTLE_NOTES = [
    "Every meal becomes a little memory when we share the same table.",
    "Makanan enak itu biasa, makan bareng kamu yang bikin istimewa.",
    "Some places we visit once, some stories we keep forever.",
    "Tempat makan boleh ganti, tapi teman makannya tetap kamu.",
    "Good food, good mood, and you across the table.",
    "Setiap suapan punya cerita, setiap cerita ada kita.",
    "Let's keep finding new places, and keep coming back to the old ones.",
    "Lapar itu sementara, kenangannya selamanya.",
    "The best seat in any restaurant is the one next to you.",
    "Dari warung kecil sampai kafe estetik, semuanya jadi cerita kita.",
    "Our love language: sharing the last bite.",
    "Rating bintang lima bukan untuk makanannya, tapi untuk momennya.",
    "Every new place is a little adventure with you.",
    "Kenyang di perut, hangat di hati.",
    "Same table, different places, same us.",
    "Kita nggak cuma cari tempat makan, kita lagi kumpulin kenangan.",
    "Here's to more meals, more laughs, and more us."
];


// =====================================================
// 2. HELPER UMUM
// =====================================================

function escapeHTML(value) {
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}


function hasSupabaseClient() {
    return (
        typeof window.supabaseClient !== "undefined" &&
        window.supabaseClient !== null
    );
}


// Ambil parameter dari URL, contoh:
// restaurant.html?id=123  → getUrlParam("id") = "123"
function getUrlParam(name) {
    const params = new URLSearchParams(window.location.search);
    return params.get(name);
}


// Dipakai halaman detail restoran
function getSelectedRestaurantId() {
    return getUrlParam("id");
}


// Ubah angka rating menjadi bintang, contoh 4 → ★★★★☆
function renderStars(rating) {
    const rounded = Math.round(Number(rating) || 0);
    let stars = "";

    for (let i = 1; i <= 5; i++) {
        stars += i <= rounded ? "★" : "☆";
    }

    return stars;
}


// Rata-rata rating dari daftar review
function calculateAverageRating(reviews) {
    if (!reviews || reviews.length === 0) {
        return 0;
    }

    const total = reviews.reduce(function(sum, review) {
        return sum + Number(review.rating || 0);
    }, 0);

    return Number((total / reviews.length).toFixed(1));
}


// Format tanggal Indonesia, contoh: 16 Desember 2026
function formatDate(value) {
    if (!value) return "";

    // Tanggal tanpa jam ("2026-12-16") dibaca sebagai tanggal lokal,
    // supaya tidak bergeser satu hari karena zona waktu.
    const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value));

    const date = dateOnly
        ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
        : new Date(value);

    if (Number.isNaN(date.getTime())) return "";

    return date.toLocaleDateString("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric"
    });
}


// Tanggal hari ini dalam format "2026-12-16" (untuk input tanggal)
function getTodayDateString() {
    const now = new Date();

    return now.getFullYear() + "-" +
        String(now.getMonth() + 1).padStart(2, "0") + "-" +
        String(now.getDate()).padStart(2, "0");
}


// Tanggal kunjungan sebuah review.
// Review lama yang belum punya visited_at memakai tanggal dibuat.
function getReviewDate(review) {
    if (review.visited_at) {
        return review.visited_at;
    }

    return String(review.created_at || "").substring(0, 10);
}


// Urutkan review dari kunjungan terbaru
function sortReviewsByVisit(reviews) {
    return reviews.slice().sort(function(a, b) {
        const byVisit = getReviewDate(b).localeCompare(getReviewDate(a));

        if (byVisit !== 0) return byVisit;

        return String(b.created_at || "").localeCompare(String(a.created_at || ""));
    });
}


// Format angka jadi Rupiah, contoh 25000 → "Rp 25.000"
function formatRupiah(value) {
    return "Rp " + Number(value || 0).toLocaleString("id-ID");
}


// Ambil angka dari teks harga, contoh "25.000" → 25000
// Mengembalikan null kalau kosong.
function parsePrice(text) {
    const digits = String(text || "").replace(/\D/g, "");

    return digits ? Number(digits) : null;
}


// Cek & rapikan link Google Maps.
// Mengembalikan link yang aman, atau null kalau bukan link Google Maps.
function normalizeGoogleMapsUrl(value) {
    let raw = String(value || "").trim();

    if (!raw) return null;

    // Kalau orang lupa menulis https://
    if (!/^https?:\/\//i.test(raw)) {
        raw = "https://" + raw;
    }

    try {
        const parsed = new URL(raw);
        const hostname = parsed.hostname.toLowerCase();

        const allowedHosts = [
            "google.com",
            "www.google.com",
            "maps.google.com",
            "google.co.id",
            "www.google.co.id",
            "maps.google.co.id",
            "maps.app.goo.gl",
            "goo.gl"
        ];

        const isGoogleMaps =
            allowedHosts.includes(hostname) ||
            hostname.endsWith(".google.com") ||
            hostname.endsWith(".google.co.id");

        if (
            parsed.protocol !== "https:" &&
            parsed.protocol !== "http:"
        ) {
            return null;
        }

        if (!isGoogleMaps) {
            return null;
        }

        return parsed.href;

    } catch {
        return null;
    }
}


// Kunci tombol supaya tidak diklik dua kali saat menyimpan
function setButtonLoading(button, isLoading, loadingText) {
    if (!button) return;

    if (isLoading) {
        button.dataset.originalText = button.textContent;
        button.disabled = true;
        button.textContent = loadingText || "Menyimpan...";
    } else {
        button.disabled = false;
        button.textContent =
            button.dataset.originalText || button.textContent;
    }
}


// Kalau halaman dibuka dari link "Reset password" di email,
// langsung bawa ke halaman reset password (dari halaman mana pun).
if (hasSupabaseClient()) {
    supabaseClient.auth.onAuthStateChange(function(event) {
        if (
            event === "PASSWORD_RECOVERY" &&
            !document.getElementById("reset-password-form")
        ) {
            window.location.replace("reset-password.html");
        }
    });
}


// =====================================================
// 3. IDENTITAS & HAK AKSES
// -----------------------------------------------------
// Siapa yang sedang membuka website?
// - Kalau ada sesi login Supabase → ambil nama dari tabel profiles
// - Kalau tidak login tapi memilih "Tamu" → mode tamu
// =====================================================

async function getCurrentAuthUser() {
    if (!hasSupabaseClient()) {
        console.warn("Supabase client tidak tersedia.");
        return null;
    }

    try {
        const { data, error } =
            await supabaseClient.auth.getSession();

        if (error) {
            console.error("Gagal mengambil sesi:", error);
            return null;
        }

        return data?.session?.user || null;

    } catch (error) {
        console.error("Supabase error:", error);
        return null;
    }
}


async function loadCurrentIdentity() {
    const guestIdentity = {
        isLoggedIn: false,
        isGuest: localStorage.getItem("selectedUser") === "Tamu",
        user: null,
        profile: null,
        name: "Tamu",
        canManageRestaurants: false,
        canWriteReviews: false
    };

    const user = await getCurrentAuthUser();

    if (!user) {
        return guestIdentity;
    }

    const { data: profile, error } = await supabaseClient
        .from("profiles")
        .select("id, name, role")
        .eq("id", user.id)
        .maybeSingle();

    if (error) {
        console.error("Gagal mengambil profile:", error);
    }

    const name = profile?.name || "";

    return {
        isLoggedIn: true,
        isGuest: false,
        user: user,
        profile: profile || null,
        name: name || "kamu",
        canManageRestaurants: name === OWNER_NAME,
        canWriteReviews: MEMBER_NAMES.includes(name)
    };
}


// Disimpan supaya tidak mengambil data yang sama berkali-kali
let currentIdentityPromise = null;

function getCurrentIdentity() {
    if (!currentIdentityPromise) {
        currentIdentityPromise = loadCurrentIdentity();
    }

    return currentIdentityPromise;
}


// Penjaga halaman.
// level:
//  "viewer"   → boleh login atau Tamu
//  "reviewer" → harus Ella atau Arka
//  "owner"    → harus Ella
async function requireAccess(level) {
    const identity = await getCurrentIdentity();

    if (level === "viewer") {
        if (identity.isLoggedIn || identity.isGuest) {
            return identity;
        }

        window.location.replace("index.html");
        return null;
    }

    if (!identity.isLoggedIn) {
        alert("Kamu harus login terlebih dahulu ♡");
        window.location.replace("index.html");
        return null;
    }

    if (level === "reviewer" && !identity.canWriteReviews) {
        alert("Akun ini belum bisa menulis review ♡");
        window.location.replace("dashboard.html");
        return null;
    }

    if (level === "owner" && !identity.canManageRestaurants) {
        alert("Hanya Ella yang bisa menambah atau mengubah restoran ♡");
        window.location.replace("dashboard.html");
        return null;
    }

    return identity;
}


// =====================================================
// 4. NAVIGASI
// (fungsi-fungsi yang dipanggil lewat onclick di HTML)
// =====================================================

function goBack() {
    window.location.href = "index.html";
}


function goToDashboard() {
    window.location.href = "dashboard.html";
}


function goToRestaurant(restaurantId) {
    window.location.href =
        "restaurant.html?id=" + encodeURIComponent(restaurantId);
}


// Dipakai tombol "← Kembali" di review.html
function goBackToRestaurant() {
    const restaurantId = getUrlParam("restaurant");

    if (restaurantId) {
        goToRestaurant(restaurantId);
    } else {
        goToDashboard();
    }
}


function addRestaurant() {
    window.location.href = "add-restaurant.html";
}


async function logout() {
    if (hasSupabaseClient()) {
        const { error } = await supabaseClient.auth.signOut();

        if (error) {
            console.error("Gagal logout:", error);
        }
    }

    localStorage.removeItem("selectedUser");
    window.location.href = "index.html";
}


// =====================================================
// 5. LANDING PAGE — PILIH USER
// =====================================================

async function selectUser(user) {
    if (user === "Tamu") {
        // Pastikan sesi Ella/Arka yang lama ikut keluar,
        // supaya Tamu benar-benar hanya bisa melihat.
        if (hasSupabaseClient()) {
            await supabaseClient.auth.signOut();
        }

        localStorage.setItem("selectedUser", "Tamu");
        window.location.href = "dashboard.html";
        return;
    }

    localStorage.setItem("selectedUser", user);

    // Kalau orang yang sama masih login (belum tekan Keluar),
    // langsung ke dashboard tanpa password.
    const identity = await getCurrentIdentity();

    if (identity.isLoggedIn && identity.name === user) {
        window.location.href = "dashboard.html";
        return;
    }

    window.location.href = "login.html";
}


// =====================================================
// 6. LOGIN & LUPA PASSWORD
// =====================================================

function initLoginPage() {
    const loginForm = document.getElementById("login-form");
    const user = localStorage.getItem("selectedUser");
    const message = document.getElementById("login-message");

    // Halaman login hanya untuk Ella / Arka
    if (!USER_EMAILS[user]) {
        window.location.replace("index.html");
        return;
    }

    const title = document.getElementById("login-title");

    if (title) {
        title.textContent = `Hello, ${user}!`;
    }

    loginForm.addEventListener("submit", async function(event) {
        event.preventDefault();

        const password = document.getElementById("password").value;
        const submitButton =
            loginForm.querySelector('button[type="submit"]');

        if (!hasSupabaseClient()) {
            message.textContent = "Koneksi database belum tersedia ♡";
            return;
        }

        setButtonLoading(submitButton, true, "Masuk...");
        message.textContent = "";

        const { error } = await supabaseClient.auth.signInWithPassword({
            email: USER_EMAILS[user],
            password: password
        });

        setButtonLoading(submitButton, false);

        if (error) {
            console.error(error);
            message.textContent = "Password salah ♡";
            return;
        }

        window.location.href = "dashboard.html";
    });


    const forgotPasswordButton =
        document.getElementById("forgot-password-button");

    if (forgotPasswordButton) {
        forgotPasswordButton.addEventListener("click", async function() {
            if (!hasSupabaseClient()) {
                message.textContent = "Koneksi database belum tersedia ♡";
                return;
            }

            // Alamat reset dibuat otomatis dari alamat website saat ini,
            // jadi tetap jalan di localhost maupun setelah online.
            const redirectUrl =
                new URL("reset-password.html", window.location.href).href;

            message.textContent = "Mengirim email...";

            const { error } =
                await supabaseClient.auth.resetPasswordForEmail(
                    USER_EMAILS[user],
                    { redirectTo: redirectUrl }
                );

            if (error) {
                console.error(error);
                message.textContent =
                    "Gagal mengirim email reset password ♡";
                return;
            }

            message.textContent =
                "Email reset password sudah dikirim ♡";
        });
    }
}


// =====================================================
// 7. RESET PASSWORD
// =====================================================

async function initResetPasswordPage() {
    const form = document.getElementById("reset-password-form");
    const message = document.getElementById("reset-message");
    const tagline = document.querySelector(".tagline");

    // Tampilkan akun mana yang sedang direset
    const identity = await getCurrentIdentity();

    if (tagline) {
        tagline.textContent = identity.isLoggedIn
            ? `buat password baru untuk akun ${identity.name}`
            : "buka halaman ini dari link reset password di email";
    }

    form.addEventListener("submit", async function(event) {
        event.preventDefault();

        const newPassword =
            document.getElementById("new-password").value;
        const confirmPassword =
            document.getElementById("confirm-password").value;
        const submitButton =
            form.querySelector('button[type="submit"]');

        if (newPassword.length < 6) {
            message.textContent = "Password minimal 6 karakter ♡";
            return;
        }

        if (newPassword !== confirmPassword) {
            message.textContent = "Password tidak sama ♡";
            return;
        }

        // Sesi sementara ini dibuat otomatis oleh Supabase
        // dari link yang ada di email.
        const user = await getCurrentAuthUser();

        if (!user) {
            message.textContent =
                "Link reset tidak valid atau sudah kedaluwarsa. " +
                "Minta link baru dari halaman login ♡";
            return;
        }

        setButtonLoading(submitButton, true, "Menyimpan...");

        const { error } = await supabaseClient.auth.updateUser({
            password: newPassword
        });

        setButtonLoading(submitButton, false);

        if (error) {
            console.error(error);
            message.textContent = "Password gagal disimpan ♡";
            return;
        }

        message.textContent =
            "Password berhasil diganti ♡ Mengalihkan ke dashboard...";

        setTimeout(goToDashboard, 1500);
    });
}


// =====================================================
// 8. DATA RESTORAN & REVIEW
// =====================================================

async function loadRestaurants() {
    if (!hasSupabaseClient()) {
        return [];
    }

    const { data, error } = await supabaseClient
        .from("restaurants")
        .select("*")
        .order("created_at", {
            ascending: false
        });

    if (error) {
        console.error("Gagal mengambil restoran:", error);
        return [];
    }

    return data || [];
}


// Ambil SEMUA review sekaligus (lebih cepat daripada satu per satu)
async function loadAllReviews() {
    if (!hasSupabaseClient()) {
        return [];
    }

    const { data, error } = await supabaseClient
        .from("reviews")
        .select("*")
        .order("created_at", {
            ascending: false
        });

    if (error) {
        console.error("Gagal mengambil review:", error);
        return [];
    }

    return sortReviewsByVisit(data || []);
}


// Ambil semua check-in kunjungan
async function loadAllVisits() {
    if (!hasSupabaseClient()) {
        return [];
    }

    const { data, error } = await supabaseClient
        .from("visits")
        .select("id, restaurant_id, visited_at");

    if (error) {
        console.warn("Check-in belum bisa dimuat:", error);
        return [];
    }

    return data || [];
}


// Catat check-in. Kalau tanggal itu sudah ada, tidak dibuat dobel.
async function addVisit(restaurantId, visitDate) {
    const { error } = await supabaseClient
        .from("visits")
        .upsert(
            {
                restaurant_id: restaurantId,
                visited_at: visitDate
            },
            {
                onConflict: "restaurant_id,visited_at",
                ignoreDuplicates: true
            }
        );

    if (error) {
        throw error;
    }
}


async function getRestaurantRating(restaurantId) {
    if (!hasSupabaseClient()) {
        return 0;
    }

    const { data: reviews, error } = await supabaseClient
        .from("reviews")
        .select("rating")
        .eq("restaurant_id", restaurantId);

    if (error) {
        console.error("Gagal mengambil rating:", error);
        return 0;
    }

    return calculateAverageRating(reviews);
}


// =====================================================
// 9. FOTO
// =====================================================

// Kecilkan foto sebelum diunggah (hasilnya JPG, sisi terpanjang 1600px).
function compressImage(file, maxSize = 1600, quality = 0.82) {
    return new Promise(function(resolve, reject) {
        const objectUrl = URL.createObjectURL(file);
        const image = new Image();

        image.onload = function() {
            URL.revokeObjectURL(objectUrl);

            const width = image.naturalWidth;
            const height = image.naturalHeight;
            const scale = Math.min(1, maxSize / Math.max(width, height));

            const canvas = document.createElement("canvas");
            canvas.width = Math.round(width * scale);
            canvas.height = Math.round(height * scale);

            const context = canvas.getContext("2d");

            // Latar putih supaya PNG transparan tidak jadi hitam
            context.fillStyle = "#ffffff";
            context.fillRect(0, 0, canvas.width, canvas.height);
            context.drawImage(image, 0, 0, canvas.width, canvas.height);

            canvas.toBlob(function(blob) {
                if (blob) {
                    resolve(blob);
                } else {
                    reject(new Error("Gagal mengompres foto."));
                }
            }, "image/jpeg", quality);
        };

        image.onerror = function() {
            URL.revokeObjectURL(objectUrl);
            reject(new Error("Format foto tidak bisa dibaca browser."));
        };

        image.src = objectUrl;
    });
}


// Unggah satu foto ke Storage. Mengembalikan path file-nya.
async function uploadImage(bucket, folder, file) {
    let body = file;
    let contentType = file.type || "application/octet-stream";
    let extension =
        (file.name.split(".").pop() || "jpg").toLowerCase();

    try {
        body = await compressImage(file);
        contentType = "image/jpeg";
        extension = "jpg";
    } catch (error) {
        // Kalau gagal dikompres, unggah file aslinya saja
        console.warn("Foto diunggah tanpa kompres:", error);
    }

    const path =
        folder + "/" +
        Date.now() + "-" +
        Math.random().toString(36).substring(2, 8) +
        "." + extension;

    const { error } = await supabaseClient
        .storage
        .from(bucket)
        .upload(path, body, {
            contentType: contentType,
            upsert: false
        });

    if (error) {
        throw error;
    }

    return path;
}


// review_photos.photo_url berisi path file di bucket.
// Fungsi ini mengubahnya menjadi link gambar yang bisa ditampilkan.
function getReviewPhotoUrl(photoPath) {
    if (!photoPath) return "";

    if (/^https?:\/\//i.test(photoPath)) {
        return photoPath;
    }

    const { data } = supabaseClient
        .storage
        .from(REVIEW_PHOTO_BUCKET)
        .getPublicUrl(photoPath);

    return data.publicUrl;
}


// Ambil path file dari link publik Storage (untuk menghapus file lama)
function getStoragePathFromPublicUrl(url, bucket) {
    const marker = "/storage/v1/object/public/" + bucket + "/";
    const text = String(url || "");
    const index = text.indexOf(marker);

    if (index === -1) return null;

    return decodeURIComponent(
        text.substring(index + marker.length).split("?")[0]
    );
}


// Hapus foto review: file di Storage + datanya di tabel review_photos
async function deleteReviewPhotos(photos) {
    if (!photos || photos.length === 0) return;

    const paths = photos
        .map(function(photo) { return photo.photo_url; })
        .filter(function(path) {
            return path && !/^https?:\/\//i.test(path);
        });

    if (paths.length > 0) {
        const { error: storageError } = await supabaseClient
            .storage
            .from(REVIEW_PHOTO_BUCKET)
            .remove(paths);

        if (storageError) {
            console.error("Gagal menghapus file foto:", storageError);
        }
    }

    const ids = photos.map(function(photo) { return photo.id; });

    const { error } = await supabaseClient
        .from("review_photos")
        .delete()
        .in("id", ids);

    if (error) {
        throw error;
    }
}


// =====================================================
// 10. DASHBOARD
// =====================================================

let dashboardRestaurants = [];
let dashboardReviews = [];
let dashboardVisits = [];
let currentJourneyFilter = "all";


async function initDashboardPage() {
    const identity = await requireAccess("viewer");

    if (!identity) return;

    // Sapaan
    const welcomeTitle = document.getElementById("welcome-title");

    if (welcomeTitle) {
        welcomeTitle.textContent = `Hai, ${identity.name}! ♡`;
    }

    // Little Note berganti setiap refresh
    renderLittleNote();

    // Tombol tambah restoran hanya untuk Ella
    const ownerActions = document.getElementById("owner-actions");

    if (ownerActions) {
        ownerActions.style.display =
            identity.canManageRestaurants ? "block" : "none";
    }

    // Ambil data restoran & review bersamaan
    const results = await Promise.all([
        loadRestaurants(),
        loadAllReviews(),
        loadAllVisits()
    ]);

    dashboardRestaurants = results[0];
    dashboardReviews = results[1];
    dashboardVisits = results[2];

    displayRestaurants(dashboardRestaurants);
    renderFoodJourney();
    renderFavoritePlaces();
    renderLittleThings();

    // Pencarian
    const searchInput = document.getElementById("search-input");

    if (searchInput) {
        searchInput.addEventListener("input", function() {
            const keyword = searchInput.value.trim().toLowerCase();

            const filtered = dashboardRestaurants.filter(function(restaurant) {
                const name = (restaurant.name || "").toLowerCase();
                const location = (restaurant.location || "").toLowerCase();

                return name.includes(keyword) || location.includes(keyword);
            });

            displayRestaurants(filtered, keyword);
        });
    }
}


// ---------- LITTLE NOTES ----------
// Pilih satu catatan secara acak, dan usahakan tidak sama
// dengan catatan yang tampil sebelumnya.

function renderLittleNote() {
    const noteText = document.getElementById("little-note-text");

    if (!noteText || LITTLE_NOTES.length === 0) return;

    let lastIndex = -1;

    try {
        lastIndex = Number(localStorage.getItem("lastLittleNote"));
    } catch {
        lastIndex = -1;
    }

    let index = Math.floor(Math.random() * LITTLE_NOTES.length);

    if (LITTLE_NOTES.length > 1 && index === lastIndex) {
        index = (index + 1) % LITTLE_NOTES.length;
    }

    try {
        localStorage.setItem("lastLittleNote", String(index));
    } catch {
        // Tidak apa-apa kalau browser menolak menyimpan
    }

    noteText.textContent = LITTLE_NOTES[index];
}


function getReviewsForRestaurant(restaurantId) {
    return dashboardReviews.filter(function(review) {
        return review.restaurant_id === restaurantId;
    });
}


function getVisitCount(restaurantId) {
    return dashboardVisits.filter(function(visit) {
        return visit.restaurant_id === restaurantId;
    }).length;
}


function displayRestaurants(restaurants, keyword) {
    const restaurantList = document.getElementById("restaurant-list");
    const restaurantCount = document.getElementById("restaurant-count");

    restaurantList.innerHTML = "";

    if (restaurantCount) {
        restaurantCount.textContent =
            restaurants.length + (restaurants.length === 1 ? " place" : " places");
    }

    if (!restaurants || restaurants.length === 0) {
        restaurantList.innerHTML = keyword
            ? `
                <div class="empty-result">
                    <p>Tempat tidak ditemukan ♡</p>
                    <span>Coba kata kunci lain</span>
                </div>
            `
            : `
                <div class="empty-result">
                    <p>Belum ada restoran di sini ♡</p>
                    <span>Tambahkan restoran pertama kalian!</span>
                </div>
            `;
        return;
    }

    restaurants.forEach(function(restaurant) {
        const rating = calculateAverageRating(
            getReviewsForRestaurant(restaurant.id)
        );

        const visitCount = getVisitCount(restaurant.id);

        const ratingText =
            (rating > 0 ? "★ " + rating.toFixed(1) : "☆ Belum ada rating") +
            (visitCount > 0 ? " · " + visitCount + "x ke sini" : "");

        const card = document.createElement("div");
        card.className = "restaurant-card";

        const image = restaurant.image_url || PLACEHOLDER_IMAGE;
        const name = restaurant.name || "Restaurant";
        const location = restaurant.location || "Lokasi belum ditambahkan";

        card.innerHTML = `
            <img
                src="${escapeHTML(image)}"
                alt="${escapeHTML(name)}"
                class="restaurant-image"
            >

            <div class="restaurant-info">
                <h3 class="restaurant-name">${escapeHTML(name)}</h3>
                <p class="restaurant-location">${escapeHTML(location)}</p>

                <p class="restaurant-rating">
                    ${escapeHTML(ratingText)}
                </p>
            </div>
        `;

        card.addEventListener("click", function() {
            goToRestaurant(restaurant.id);
        });

        restaurantList.appendChild(card);
    });
}


// ---------- FOOD JOURNEY ----------

function filterFoodJourney(person, button) {
    currentJourneyFilter = person;

    document
        .querySelectorAll(".journey-filter button")
        .forEach(function(item) {
            item.classList.remove("active");
        });

    if (button) {
        button.classList.add("active");
    }

    renderFoodJourney();
}


function renderFoodJourney() {
    const list = document.getElementById("food-journey-list");

    if (!list) return;

    const reviews = currentJourneyFilter === "all"
        ? dashboardReviews
        : dashboardReviews.filter(function(review) {
            return review.user_name === currentJourneyFilter;
        });

    // Statistik
    const placeIds = new Set(
        reviews.map(function(review) { return review.restaurant_id; })
    );

    document.getElementById("journey-place-count").textContent =
        placeIds.size;

    document.getElementById("journey-review-count").textContent =
        reviews.length;

    document.getElementById("journey-average-rating").textContent =
        calculateAverageRating(reviews).toFixed(1);

    // Daftar perjalanan
    list.innerHTML = "";

    if (reviews.length === 0) {
        list.innerHTML = `
            <div class="journey-empty">
                Belum ada cerita di sini ♡
            </div>
        `;
        return;
    }

    reviews.forEach(function(review) {
        const restaurant = dashboardRestaurants.find(function(item) {
            return item.id === review.restaurant_id;
        });

        const item = document.createElement("div");
        item.className = "journey-item";

        item.innerHTML = `
            <p class="journey-date">
                ${escapeHTML(formatDate(getReviewDate(review)))}
            </p>

            <div class="journey-card">
                <div class="journey-card-header">
                    <div>
                        <h3 class="journey-restaurant">
                            ${escapeHTML(restaurant ? restaurant.name : "Restoran")}
                        </h3>
                        <p class="journey-user">
                            oleh ${escapeHTML(review.user_name || "—")}
                        </p>
                    </div>

                    <span class="journey-rating">
                        ${renderStars(review.rating)}
                    </span>
                </div>

                <p class="journey-review">
                    ${escapeHTML(review.review_text || "")}
                </p>
            </div>
        `;

        item.querySelector(".journey-card")
            .addEventListener("click", function() {
                goToRestaurant(review.restaurant_id);
            });

        list.appendChild(item);
    });
}


// ---------- OUR FAVORITE PLACES ----------
// Restoran dengan rata-rata rating 4 ke atas, maksimal 6 tempat.

function renderFavoritePlaces() {
    const list = document.getElementById("favorite-places-list");
    const count = document.getElementById("favorite-place-count");

    if (!list) return;

    const favorites = dashboardRestaurants
        .map(function(restaurant) {
            const reviews = getReviewsForRestaurant(restaurant.id);

            return {
                restaurant: restaurant,
                reviewCount: reviews.length,
                average: calculateAverageRating(reviews)
            };
        })
        .filter(function(item) {
            return item.reviewCount > 0 && item.average >= 4;
        })
        .sort(function(a, b) {
            return (b.average - a.average) || (b.reviewCount - a.reviewCount);
        })
        .slice(0, 6);

    if (count) {
        count.textContent =
            favorites.length + (favorites.length === 1 ? " place" : " places");
    }

    list.innerHTML = "";

    if (favorites.length === 0) {
        list.innerHTML = `
            <div class="favorite-place-empty">
                Belum ada tempat favorit. Kasih rating ★4 ke atas ya ♡
            </div>
        `;
        return;
    }

    favorites.forEach(function(item, index) {
        const restaurant = item.restaurant;

        const card = document.createElement("div");
        card.className = "favorite-place-card";

        card.innerHTML = `
            <img
                src="${escapeHTML(restaurant.image_url || PLACEHOLDER_IMAGE)}"
                alt="${escapeHTML(restaurant.name || "Restaurant")}"
                class="favorite-place-image"
            >

            <div class="favorite-place-content">
                <p class="favorite-place-rank">#${index + 1} FAVORITE</p>

                <h3 class="favorite-place-name">
                    ${escapeHTML(restaurant.name || "Restaurant")}
                </h3>

                <p class="favorite-place-location">
                    ${escapeHTML(restaurant.location || "Lokasi belum ditambahkan")}
                </p>

                <div class="favorite-place-rating">
                    <span class="favorite-place-stars">
                        ${renderStars(item.average)}
                    </span>
                    <span class="favorite-place-score">
                        ${item.average.toFixed(1)}
                    </span>
                </div>

                <p class="favorite-place-reviews">
                    ${item.reviewCount} review
                </p>
            </div>
        `;

        card.addEventListener("click", function() {
            goToRestaurant(restaurant.id);
        });

        list.appendChild(card);
    });
}


// ---------- LITTLE THINGS ABOUT US ----------

function renderLittleThings() {
    // Most Visited = restoran dengan check-in terbanyak.
    // (Kalau belum ada check-in sama sekali, pakai jumlah review.)
    let mostVisited = null;
    let mostVisitedCount = 0;

    const useVisits = dashboardVisits.length > 0;

    dashboardRestaurants.forEach(function(restaurant) {
        const total = useVisits
            ? getVisitCount(restaurant.id)
            : getReviewsForRestaurant(restaurant.id).length;

        if (total > mostVisitedCount) {
            mostVisited = restaurant;
            mostVisitedCount = total;
        }
    });

    const countFor = function(name) {
        return dashboardReviews.filter(function(review) {
            return review.user_name === name;
        }).length;
    };

    const setText = function(id, value) {
        const element = document.getElementById(id);

        if (element) {
            element.textContent = value;
        }
    };

    setText("most-visited-place", mostVisited ? mostVisited.name : "—");
    setText("ella-review-count", countFor("Ella"));
    setText("arka-review-count", countFor("Arka"));
    setText("total-memory-count", dashboardReviews.length);
}


// =====================================================
// 11. DETAIL RESTORAN
// =====================================================

let currentRestaurant = null;
let currentIdentity = null;


async function initRestaurantDetailPage() {
    currentIdentity = await requireAccess("viewer");

    if (!currentIdentity) return;

    const restaurantId = getSelectedRestaurantId();

    if (!restaurantId) {
        console.error("ID restoran tidak ditemukan di URL.");
        showRestaurantNotFound();
        return;
    }

    // Tombol edit/hapus restoran hanya untuk Ella
    const restaurantActions =
        document.getElementById("restaurant-actions");

    if (restaurantActions) {
        restaurantActions.style.display =
            currentIdentity.canManageRestaurants ? "flex" : "none";
    }

    // Tombol tambah review untuk Ella & Arka
    const addReviewButton =
        document.getElementById("add-review-button");

    if (addReviewButton) {
        addReviewButton.style.display =
            currentIdentity.canWriteReviews ? "block" : "none";

        addReviewButton.addEventListener("click", function() {
            window.location.href =
                "review.html?restaurant=" + encodeURIComponent(restaurantId);
        });
    }

    // Form check-in untuk Ella & Arka
    const checkinForm = document.getElementById("checkin-form");
    const checkinDate = document.getElementById("checkin-date");
    const checkinButton = document.getElementById("checkin-button");

    if (checkinForm && currentIdentity.canWriteReviews) {
        checkinForm.style.display = "flex";
        checkinDate.value = getTodayDateString();
        checkinDate.max = getTodayDateString();

        checkinButton.addEventListener("click", function() {
            checkInVisit(restaurantId, checkinDate.value, checkinButton);
        });
    }

    // Tutup lightbox dengan tombol keyboard
    document.addEventListener("keydown", function(event) {
        const lightbox = document.getElementById("photo-lightbox");

        if (!lightbox || !lightbox.classList.contains("active")) return;

        if (event.key === "Escape") closePhotoViewer();
        if (event.key === "ArrowLeft") previousPhoto();
        if (event.key === "ArrowRight") nextPhoto();
    });

    await loadRestaurantDetail(restaurantId);
}


function showRestaurantNotFound() {
    const detailName = document.getElementById("detail-name");
    const detailLocation = document.getElementById("detail-location");

    if (detailName) {
        detailName.textContent = "Restoran tidak ditemukan";
    }

    if (detailLocation) {
        detailLocation.textContent =
            "Mungkin restoran ini sudah dihapus ♡";
    }

    const actions = document.getElementById("restaurant-actions");
    const addReview = document.getElementById("add-review-button");

    if (actions) actions.style.display = "none";
    if (addReview) addReview.style.display = "none";
}


async function loadRestaurantDetail(restaurantId) {
    if (!hasSupabaseClient()) {
        console.error("Supabase client tidak tersedia.");
        return;
    }

    const { data: restaurant, error } = await supabaseClient
        .from("restaurants")
        .select("id, name, location, image_url, maps_url")
        .eq("id", restaurantId)
        .maybeSingle();

    if (error || !restaurant) {
        console.error("Gagal mengambil detail restoran:", error);
        showRestaurantNotFound();
        return;
    }

    currentRestaurant = restaurant;

    document.title = restaurant.name + " — Satu Meja";

    const detailName = document.getElementById("detail-name");

    if (detailName) {
        detailName.textContent = restaurant.name;
    }

    const detailLocation = document.getElementById("detail-location");

    if (detailLocation) {
        detailLocation.textContent =
            `📍 ${restaurant.location || "Lokasi belum ditambahkan"}`;

        const oldButton = document.getElementById(
            "restaurant-maps-button"
        );

        if (oldButton) {
            oldButton.remove();
        }

        const mapsUrl = normalizeGoogleMapsUrl(restaurant.maps_url);

        if (mapsUrl) {
            const mapsButton = document.createElement("a");

            mapsButton.id = "restaurant-maps-button";
            mapsButton.className = "maps-link-button";
            mapsButton.href = mapsUrl;
            mapsButton.target = "_blank";
            mapsButton.rel = "noopener noreferrer";
            mapsButton.textContent = "Lihat di Google Maps";

            detailLocation.insertAdjacentElement(
                "afterend",
                mapsButton
            );
        }
    }

    const detailImage = document.getElementById("detail-image");

    if (detailImage) {
        detailImage.src = restaurant.image_url || PLACEHOLDER_IMAGE;
        detailImage.alt = restaurant.name;
    }

    await Promise.all([
        loadRestaurantVisits(restaurant.id),
        loadRestaurantReviews(restaurant.id)
    ]);
}


// ---------- OUR VISITS / CHECK-IN ----------

async function loadRestaurantVisits(restaurantId) {
    const list = document.getElementById("visit-list");
    const count = document.getElementById("visit-count");
    const summary = document.getElementById("visit-summary");

    if (!list) return;

    const { data, error } = await supabaseClient
        .from("visits")
        .select("id, visited_at")
        .eq("restaurant_id", restaurantId)
        .order("visited_at", {
            ascending: false
        });

    if (error) {
        console.warn("Check-in belum bisa dimuat:", error);
        list.innerHTML = "";
        summary.textContent = "Data kunjungan belum tersedia.";
        return;
    }

    // Urutkan dari kunjungan terbaru
    const visits = (data || []).slice().sort(function(a, b) {
        return String(b.visited_at).localeCompare(String(a.visited_at));
    });

    count.textContent = visits.length + " kali";
    list.innerHTML = "";

    if (visits.length === 0) {
        summary.textContent = "";
        list.innerHTML = `
            <p class="visit-empty">
                Belum ada check-in di sini ♡
            </p>
        `;
        return;
    }

    const latest = visits[0].visited_at;
    const first = visits[visits.length - 1].visited_at;

    summary.textContent = visits.length === 1
        ? `Kita ke sini pada ${formatDate(first)} ♡`
        : `Sudah ${visits.length} kali ke sini ♡ Pertama ${formatDate(first)}, terakhir ${formatDate(latest)}.`;

    const canEdit = currentIdentity && currentIdentity.canWriteReviews;

    visits.forEach(function(visit) {
        const chip = document.createElement("span");
        chip.className = "visit-chip";

        const label = document.createElement("span");
        label.textContent = "📍 " + formatDate(visit.visited_at);
        chip.appendChild(label);

        if (canEdit) {
            const remove = document.createElement("button");
            remove.type = "button";
            remove.className = "visit-chip-remove";
            remove.textContent = "×";
            remove.setAttribute("aria-label", "Hapus check-in");

            remove.addEventListener("click", function() {
                deleteVisit(visit, restaurantId);
            });

            chip.appendChild(remove);
        }

        list.appendChild(chip);
    });
}


async function checkInVisit(restaurantId, visitDate, button) {
    if (!visitDate) {
        alert("Pilih tanggalnya dulu ya ♡");
        return;
    }

    if (visitDate > getTodayDateString()) {
        alert("Tanggalnya belum terjadi nih ♡");
        return;
    }

    setButtonLoading(button, true, "Menyimpan...");

    const { error } = await supabaseClient
        .from("visits")
        .insert({
            restaurant_id: restaurantId,
            visited_at: visitDate
        });

    setButtonLoading(button, false);

    if (error) {
        console.error("Check-in gagal:", error);

        // 23505 = tanggal ini sudah pernah check-in
        if (error.code === "23505") {
            alert("Kita sudah check-in di tanggal itu ♡");
        } else {
            alert("Check-in gagal disimpan ♡");
        }

        return;
    }

    await loadRestaurantVisits(restaurantId);
}


async function deleteVisit(visit, restaurantId) {
    const yes = confirm(
        `Hapus check-in tanggal ${formatDate(visit.visited_at)}?`
    );

    if (!yes) return;

    const { error } = await supabaseClient
        .from("visits")
        .delete()
        .eq("id", visit.id);

    if (error) {
        console.error("Gagal menghapus check-in:", error);
        alert("Check-in gagal dihapus ♡");
        return;
    }

    await loadRestaurantVisits(restaurantId);
}


async function updateDetailRating(reviews) {
    const detailRating = document.getElementById("detail-rating");

    if (!detailRating) return;

    const rating = calculateAverageRating(reviews);

    detailRating.textContent = rating > 0
        ? `⭐ ${rating}`
        : "☆ Belum ada rating";
}


async function loadRestaurantReviews(restaurantId) {
    const container = document.getElementById("saved-reviews");

    if (!container) return;

    const baseColumns =
        "*, review_photos(id, photo_url, created_at)";

    let { data: reviews, error } = await supabaseClient
        .from("reviews")
        .select(baseColumns + ", review_items(id, menu_name, price, created_at)")
        .eq("restaurant_id", restaurantId)
        .order("created_at", {
            ascending: false
        });

    // Cadangan: kalau tabel review_items belum dibuat di Supabase,
    // tetap tampilkan review tanpa menu.
    if (error) {
        console.warn("Menu review belum bisa dimuat:", error);

        const retry = await supabaseClient
            .from("reviews")
            .select(baseColumns)
            .eq("restaurant_id", restaurantId)
            .order("created_at", {
                ascending: false
            });

        reviews = retry.data;
        error = retry.error;
    }

    if (error) {
        console.error("Gagal mengambil review:", error);
        container.innerHTML = `
            <div class="review-empty">
                Review gagal dimuat. Coba muat ulang halaman ♡
            </div>
        `;
        return;
    }

    updateDetailRating(reviews || []);

    reviews = sortReviewsByVisit(reviews || []);

    container.innerHTML = "";

    if (!reviews || reviews.length === 0) {
        container.innerHTML = `
            <div class="review-empty">
                Belum ada review untuk tempat ini ♡
            </div>
        `;
        return;
    }

    const myUserId = currentIdentity?.user?.id || null;

    reviews.forEach(function(review) {
        const photos = (review.review_photos || [])
            .slice()
            .sort(function(a, b) {
                return new Date(a.created_at) - new Date(b.created_at);
            });

        const photoUrls = photos.map(function(photo) {
            return getReviewPhotoUrl(photo.photo_url);
        });

        const isMine = myUserId && review.user_id === myUserId;

        // Menu & harga
        const menuItems = (review.review_items || [])
            .slice()
            .sort(function(a, b) {
                return new Date(a.created_at) - new Date(b.created_at);
            });

        const pricedItems = menuItems.filter(function(item) {
            return item.price !== null && item.price !== undefined;
        });

        const menuTotal = pricedItems.reduce(function(sum, item) {
            return sum + Number(item.price);
        }, 0);

        const menuHTML = menuItems.length > 0 ? `
            <div class="review-menu">
                <p class="review-menu-title">🍽️ MENU</p>

                ${menuItems.map(function(item) {
                    const hasPrice =
                        item.price !== null && item.price !== undefined;

                    return `
                        <div class="review-menu-item">
                            <span>${escapeHTML(item.menu_name)}</span>
                            <span>${hasPrice ? formatRupiah(item.price) : "—"}</span>
                        </div>
                    `;
                }).join("")}

                ${pricedItems.length > 1 ? `
                    <div class="review-menu-total">
                        <span>Total</span>
                        <span>${formatRupiah(menuTotal)}</span>
                    </div>
                ` : ""}
            </div>
        ` : "";

        const card = document.createElement("div");
        card.className = "review-card";

        card.innerHTML = `
            <div class="review-header">
                <div>
                    <h3>${escapeHTML(review.user_name || "—")}</h3>
                    <p class="review-stars">${renderStars(review.rating)}</p>
                </div>

                <span class="review-date">
                    ${escapeHTML(formatDate(getReviewDate(review)))}
                </span>
            </div>

            <p class="review-text">${escapeHTML(review.review_text || "")}</p>

            ${menuHTML}

            ${photoUrls.length > 0 ? `
                <div class="review-photo-gallery">
                    ${photoUrls.map(function(url, index) {
                        return `
                            <img
                                src="${escapeHTML(url)}"
                                alt="Foto review ${index + 1}"
                                data-index="${index}"
                                loading="lazy"
                            >
                        `;
                    }).join("")}
                </div>
            ` : ""}

            ${isMine ? `
                <div class="review-actions">
                    <button type="button" class="edit-review-button">
                        ✏️ Edit
                    </button>
                    <button type="button" class="delete-review-button">
                        🗑️ Hapus
                    </button>
                </div>
            ` : ""}
        `;

        // Klik foto → buka lightbox
        card.querySelectorAll(".review-photo-gallery img")
            .forEach(function(img) {
                img.addEventListener("click", function() {
                    openPhotoViewer(photoUrls, Number(img.dataset.index));
                });
            });

        if (isMine) {
            card.querySelector(".edit-review-button")
                .addEventListener("click", function() {
                    window.location.href =
                        "review.html?restaurant=" +
                        encodeURIComponent(restaurantId) +
                        "&review=" +
                        encodeURIComponent(review.id);
                });

            card.querySelector(".delete-review-button")
                .addEventListener("click", function() {
                    deleteReview(review, photos);
                });
        }

        container.appendChild(card);
    });
}


async function deleteReview(review, photos) {
    const yes = confirm("Hapus review ini beserta fotonya?");

    if (!yes) return;

    try {
        await deleteReviewPhotos(photos);

        const { error } = await supabaseClient
            .from("reviews")
            .delete()
            .eq("id", review.id);

        if (error) throw error;

        alert("Review berhasil dihapus ♡");

        await loadRestaurantReviews(currentRestaurant.id);

    } catch (error) {
        console.error("Gagal menghapus review:", error);
        alert("Review gagal dihapus ♡");
    }
}


function editRestaurant() {
    if (!currentRestaurant) return;

    window.location.href =
        "add-restaurant.html?id=" + encodeURIComponent(currentRestaurant.id);
}


async function deleteRestaurant() {
    if (!currentRestaurant) return;

    const yes = confirm(
        `Hapus "${currentRestaurant.name}"?\n\n` +
        "Semua review dan foto di restoran ini juga akan terhapus."
    );

    if (!yes) return;

    try {
        // 1. Ambil semua review + foto restoran ini
        const { data: reviews, error: reviewsError } = await supabaseClient
            .from("reviews")
            .select("id, review_photos(id, photo_url)")
            .eq("restaurant_id", currentRestaurant.id);

        if (reviewsError) throw reviewsError;

        // 2. Hapus semua foto review
        const allPhotos = [];

        (reviews || []).forEach(function(review) {
            (review.review_photos || []).forEach(function(photo) {
                allPhotos.push(photo);
            });
        });

        await deleteReviewPhotos(allPhotos);

        // 3. Hapus semua review
        if (reviews && reviews.length > 0) {
            const { error: deleteReviewsError } = await supabaseClient
                .from("reviews")
                .delete()
                .eq("restaurant_id", currentRestaurant.id);

            if (deleteReviewsError) throw deleteReviewsError;
        }

        // 4. Hapus foto restoran (kalau disimpan di Storage kita)
        const imagePath = getStoragePathFromPublicUrl(
            currentRestaurant.image_url,
            RESTAURANT_PHOTO_BUCKET
        );

        if (imagePath) {
            await supabaseClient
                .storage
                .from(RESTAURANT_PHOTO_BUCKET)
                .remove([imagePath]);
        }

        // 5. Hapus restorannya
        const { error } = await supabaseClient
            .from("restaurants")
            .delete()
            .eq("id", currentRestaurant.id);

        if (error) throw error;

        alert("Restoran berhasil dihapus ♡");
        goToDashboard();

    } catch (error) {
        console.error("Gagal menghapus restoran:", error);
        alert("Restoran gagal dihapus ♡");
    }
}


// =====================================================
// 12. LIGHTBOX FOTO
// =====================================================

let lightboxPhotos = [];
let lightboxIndex = 0;


function openPhotoViewer(photos, index) {
    lightboxPhotos = photos || [];
    lightboxIndex = index || 0;

    const lightbox = document.getElementById("photo-lightbox");

    if (!lightbox || lightboxPhotos.length === 0) return;

    const showNav = lightboxPhotos.length > 1;

    document.getElementById("lightbox-prev").style.display =
        showNav ? "block" : "none";

    document.getElementById("lightbox-next").style.display =
        showNav ? "block" : "none";

    updateLightboxImage();

    lightbox.classList.add("active");
    document.body.style.overflow = "hidden";
}


function updateLightboxImage() {
    document.getElementById("lightbox-image").src =
        lightboxPhotos[lightboxIndex];

    document.getElementById("lightbox-counter").textContent =
        (lightboxIndex + 1) + " / " + lightboxPhotos.length;
}


// Dipanggil saat klik latar gelap (dengan event)
// atau tombol × (tanpa event)
function closePhotoViewer(event) {
    const lightbox = document.getElementById("photo-lightbox");

    if (!lightbox) return;

    // Klik di foto atau tombol panah → jangan ditutup
    if (event && event.target !== lightbox) return;

    lightbox.classList.remove("active");
    document.body.style.overflow = "";
}


function previousPhoto(event) {
    if (event) event.stopPropagation();
    if (lightboxPhotos.length === 0) return;

    lightboxIndex =
        (lightboxIndex - 1 + lightboxPhotos.length) % lightboxPhotos.length;

    updateLightboxImage();
}


function nextPhoto(event) {
    if (event) event.stopPropagation();
    if (lightboxPhotos.length === 0) return;

    lightboxIndex = (lightboxIndex + 1) % lightboxPhotos.length;

    updateLightboxImage();
}


// =====================================================
// 13. TAMBAH / EDIT RESTORAN
// -----------------------------------------------------
// add-restaurant.html          → tambah restoran baru
// add-restaurant.html?id=...   → edit restoran
// =====================================================

async function initRestaurantFormPage() {
    const identity = await requireAccess("owner");

    if (!identity) return;

    const form = document.getElementById("restaurant-form");
    const nameInput = document.getElementById("restaurant-name");
    const searchInput = document.getElementById("location-search");
    const searchButton = document.getElementById("search-location-button");
    const locationInput = document.getElementById("restaurant-location");
    const resultsContainer = document.getElementById("location-results");
    const statusContainer = document.getElementById("location-status");
    const selectedContainer = document.getElementById("location-selected");
    const changeButton = document.getElementById("change-location-button");
    const manualButton = document.getElementById("manual-location-button");
    const mapsInput = document.getElementById("restaurant-maps-url");
    const imageInput = document.getElementById("restaurant-image");
    const currentImage = document.getElementById("current-restaurant-image");
    const submitButton = document.getElementById("restaurant-submit-button");

    const editId = getUrlParam("id");
    let editingRestaurant = null;

    // Lokasi dianggap sah kalau dipilih dari hasil pencarian,
    // ditulis manual, atau lokasi lama saat edit.
    let locationConfirmed = false;
    let searchInProgress = false;


    // ---------- MODE EDIT ----------

    if (editId) {
        const { data, error } = await supabaseClient
            .from("restaurants")
            .select("id, name, location, image_url, maps_url")
            .eq("id", editId)
            .maybeSingle();

        if (error || !data) {
            console.error("Restoran untuk diedit tidak ditemukan:", error);
            alert("Restoran tidak ditemukan ♡");
            goToDashboard();
            return;
        }

        editingRestaurant = data;

        document.title = "Edit Restoran — Satu Meja";
        document.getElementById("restaurant-page-title").textContent =
            "Edit Restoran ♡";
        document.getElementById("restaurant-page-subtitle").textContent =
            data.name;

        nameInput.value = data.name || "";
        mapsInput.value = data.maps_url || "";

        if (data.location) {
            locationInput.value = data.location;
            locationConfirmed = true;
            changeButton.style.display = "inline-block";
        }

        if (data.image_url) {
            currentImage.src = data.image_url;
            currentImage.style.display = "block";
        }

        submitButton.textContent = "Simpan Perubahan ♡";

        // Tombol kembali mengarah ke detail restoran
        const backButton = document.querySelector(".back-dashboard");

        if (backButton) {
            backButton.onclick = function() {
                goToRestaurant(editId);
            };
        }
    }


    // ---------- CARI LOKASI (OpenStreetMap) ----------

    function resetLocation() {
        locationConfirmed = false;
        locationInput.value = "";
        locationInput.readOnly = true;
        locationInput.placeholder = "Pilih hasil pencarian lokasi";
        selectedContainer.style.display = "none";
        changeButton.style.display = "none";
    }

    function getPlaceTitle(place) {
        const address = place.address || {};

        return (
            address.amenity ||
            address.restaurant ||
            address.cafe ||
            address.fast_food ||
            address.shop ||
            place.name ||
            place.display_name ||
            "Lokasi restoran"
        );
    }

    function selectLocation(place, title, address) {
        locationConfirmed = true;
        locationInput.readOnly = true;
        locationInput.value = address;

        selectedContainer.textContent = "✓ Lokasi dipilih: " + title;
        selectedContainer.style.display = "block";
        changeButton.style.display = "inline-block";
        statusContainer.textContent = "Lokasi berhasil dipilih ♡";
        resultsContainer.replaceChildren();

        // Isi link Google Maps otomatis kalau masih kosong
        if (!mapsInput.value.trim() && place.lat && place.lon) {
            mapsInput.value =
                "https://www.google.com/maps/search/?api=1&query=" +
                place.lat + "," + place.lon;
        }
    }

    async function searchLocations() {
        const query = searchInput.value.trim();

        if (query.length < 3) {
            statusContainer.textContent =
                "Masukkan nama restoran dan kota atau alamatnya terlebih dahulu.";
            resultsContainer.replaceChildren();
            return;
        }

        if (searchInProgress) return;

        searchInProgress = true;
        searchButton.disabled = true;
        searchButton.textContent = "Mencari...";
        statusContainer.textContent = "Sedang mencari lokasi...";
        resultsContainer.replaceChildren();
        resetLocation();

        try {
            const url = new URL("https://nominatim.openstreetmap.org/search");

            url.searchParams.set("format", "jsonv2");
            url.searchParams.set("q", query);
            url.searchParams.set("limit", "6");
            url.searchParams.set("addressdetails", "1");
            url.searchParams.set("countrycodes", "id");
            url.searchParams.set("accept-language", "id");

            const response = await fetch(url.toString(), {
                headers: {
                    "Accept": "application/json"
                }
            });

            if (!response.ok) {
                throw new Error("Pencarian lokasi gagal.");
            }

            const places = await response.json();

            if (!places.length) {
                statusContainer.textContent =
                    "Lokasi belum ditemukan. Coba tambahkan nama kota, " +
                    "atau klik \"Tulis alamat sendiri\".";
                return;
            }

            statusContainer.textContent =
                "Pilih lokasi yang benar dari hasil berikut:";

            places.forEach(function(place) {
                const button = document.createElement("button");
                button.type = "button";
                button.className = "location-result";

                const address = place.display_name || "Alamat tidak tersedia";
                const title = getPlaceTitle(place);

                const strong = document.createElement("strong");
                strong.textContent = title;

                const addressText = document.createElement("span");
                addressText.textContent = address;

                button.append(strong, addressText);

                button.addEventListener("click", function() {
                    selectLocation(place, title, address);
                });

                resultsContainer.appendChild(button);
            });

        } catch (error) {
            console.error("Pencarian lokasi:", error);
            statusContainer.textContent =
                "Pencarian gagal. Periksa koneksi internet lalu coba lagi.";
        } finally {
            searchInProgress = false;
            searchButton.disabled = false;
            searchButton.textContent = "Cari lokasi";
        }
    }

    searchButton.addEventListener("click", searchLocations);

    searchInput.addEventListener("keydown", function(event) {
        if (event.key === "Enter") {
            event.preventDefault();
            searchLocations();
        }
    });

    changeButton.addEventListener("click", function() {
        resetLocation();
        searchInput.focus();
        statusContainer.textContent = "Cari dan pilih lokasi yang benar.";
    });

    manualButton.addEventListener("click", function() {
        resultsContainer.replaceChildren();
        selectedContainer.style.display = "none";
        locationInput.readOnly = false;
        locationInput.placeholder = "Tulis alamat restoran";
        locationConfirmed = true;
        changeButton.style.display = "inline-block";
        statusContainer.textContent =
            "Silakan tulis alamatnya sendiri di kolom \"Alamat terpilih\" ♡";
        locationInput.focus();
    });

    // Preview foto baru
    imageInput.addEventListener("change", function() {
        const file = imageInput.files[0];

        if (!file) return;

        currentImage.src = URL.createObjectURL(file);
        currentImage.style.display = "block";
    });


    // ---------- SIMPAN ----------

    form.addEventListener("submit", async function(event) {
        event.preventDefault();

        const name = nameInput.value.trim();
        const location = locationInput.value.trim();
        const mapsRaw = mapsInput.value.trim();

        if (!name) {
            alert("Nama restoran belum diisi ♡");
            nameInput.focus();
            return;
        }

        if (!locationConfirmed || !location) {
            statusContainer.textContent =
                "Pilih lokasi dari hasil pencarian (atau tulis alamat sendiri) sebelum menyimpan.";
            searchInput.focus();
            return;
        }

        let mapsUrl = null;

        if (mapsRaw) {
            mapsUrl = normalizeGoogleMapsUrl(mapsRaw);

            if (!mapsUrl) {
                alert("Link Google Maps tidak valid ♡\nContoh: https://maps.app.goo.gl/...");
                mapsInput.focus();
                return;
            }
        }

        setButtonLoading(submitButton, true, "Menyimpan...");

        try {
            // 1. Cek restoran duplikat (huruf besar/kecil diabaikan)
            const safeName = name.replace(/[\\%_]/g, "\\$&");

            const { data: sameName, error: checkError } = await supabaseClient
                .from("restaurants")
                .select("id, name")
                .ilike("name", safeName);

            if (checkError) throw checkError;

            const duplicate = (sameName || []).find(function(item) {
                return !editingRestaurant || item.id !== editingRestaurant.id;
            });

            if (duplicate) {
                alert(`"${duplicate.name}" sudah ada di Satu Meja ♡`);
                setButtonLoading(submitButton, false);
                return;
            }

            // 2. Upload foto kalau ada
            let imageUrl = editingRestaurant ? editingRestaurant.image_url : null;
            const imageFile = imageInput.files[0];

            if (imageFile) {
                const path = await uploadImage(
                    RESTAURANT_PHOTO_BUCKET,
                    "restaurants",
                    imageFile
                );

                const { data } = supabaseClient
                    .storage
                    .from(RESTAURANT_PHOTO_BUCKET)
                    .getPublicUrl(path);

                // Hapus foto lama dari Storage
                const oldPath = getStoragePathFromPublicUrl(
                    imageUrl,
                    RESTAURANT_PHOTO_BUCKET
                );

                if (oldPath) {
                    await supabaseClient
                        .storage
                        .from(RESTAURANT_PHOTO_BUCKET)
                        .remove([oldPath]);
                }

                imageUrl = data.publicUrl;
            }

            const restaurantData = {
                name: name,
                location: location,
                maps_url: mapsUrl,
                image_url: imageUrl
            };

            // 3. Simpan ke Supabase
            let savedId;

            if (editingRestaurant) {
                const { error } = await supabaseClient
                    .from("restaurants")
                    .update(restaurantData)
                    .eq("id", editingRestaurant.id);

                if (error) throw error;

                savedId = editingRestaurant.id;

            } else {
                const { data, error } = await supabaseClient
                    .from("restaurants")
                    .insert(restaurantData)
                    .select("id")
                    .single();

                if (error) throw error;

                savedId = data.id;
            }

            alert(editingRestaurant
                ? "Restoran berhasil diperbarui ♡"
                : "Restoran berhasil disimpan ♡");

            goToRestaurant(savedId);

        } catch (error) {
            console.error("Restoran gagal disimpan:", error);

            // 23505 = nama sudah dipakai (dicek juga oleh database)
            if (error && error.code === "23505") {
                alert("Restoran dengan nama ini sudah ada ♡");
            } else {
                alert("Restoran gagal disimpan ♡");
            }

            setButtonLoading(submitButton, false);
        }
    });
}


// =====================================================
// 14. TAMBAH / EDIT REVIEW
// -----------------------------------------------------
// review.html?restaurant=ID              → review baru
// review.html?restaurant=ID&review=ID    → edit review
// =====================================================

async function initReviewPage() {
    const identity = await requireAccess("reviewer");

    if (!identity) return;

    const restaurantId = getUrlParam("restaurant");
    const reviewId = getUrlParam("review");

    if (!restaurantId) {
        alert("Restoran tidak ditemukan.");
        goToDashboard();
        return;
    }

    const form = document.getElementById("review-form");
    const visitDateInput = document.getElementById("visit-date");
    const reviewTextInput = document.getElementById("review-text");

    // Tanggal kunjungan: awalnya hari ini, tidak boleh di masa depan
    visitDateInput.value = getTodayDateString();
    visitDateInput.max = getTodayDateString();
    const ratingText = document.getElementById("rating-text");
    const stars = document.querySelectorAll(".star-rating button");
    const photoInput = document.getElementById("review-photo");
    const photoPreview = document.getElementById("photo-preview");
    const photoHint = document.getElementById("photo-hint");
    const existingGroup = document.getElementById("existing-photos-group");
    const existingContainer = document.getElementById("existing-photos");
    const submitButton = form.querySelector('button[type="submit"]');

    let selectedRating = 0;
    let editingReview = null;
    let existingPhotos = [];
    const photosToDelete = new Set();


    // ---------- NAMA RESTORAN ----------

    const { data: restaurant, error: restaurantError } = await supabaseClient
        .from("restaurants")
        .select("id, name")
        .eq("id", restaurantId)
        .maybeSingle();

    if (restaurantError || !restaurant) {
        console.error(restaurantError);
        alert("Restoran tidak ditemukan.");
        goToDashboard();
        return;
    }

    document.getElementById("review-restaurant").textContent =
        restaurant.name;


    // ---------- RATING ----------

    function setRating(value) {
        selectedRating = value;

        stars.forEach(function(star) {
            star.textContent =
                Number(star.dataset.rating) <= selectedRating ? "★" : "☆";
        });

        ratingText.textContent = selectedRating > 0
            ? selectedRating + " / 5"
            : "Belum ada rating";
    }

    stars.forEach(function(star) {
        star.addEventListener("click", function() {
            setRating(Number(star.dataset.rating));
        });
    });


    // ---------- MENU & HARGA ----------

    const menuContainer = document.getElementById("menu-items");
    const addMenuButton = document.getElementById("add-menu-item-button");

    function addMenuRow(menuName, price) {
        const row = document.createElement("div");
        row.className = "menu-item-row";

        const nameInput = document.createElement("input");
        nameInput.type = "text";
        nameInput.className = "menu-item-name";
        nameInput.placeholder = "Nama menu, misal: Mie Level 2";
        nameInput.value = menuName || "";

        const priceWrap = document.createElement("div");
        priceWrap.className = "menu-item-price-wrap";

        const currency = document.createElement("span");
        currency.textContent = "Rp";

        const priceInput = document.createElement("input");
        priceInput.type = "text";
        priceInput.inputMode = "numeric";
        priceInput.className = "menu-item-price";
        priceInput.placeholder = "25.000";
        priceInput.value = price !== null && price !== undefined
            ? Number(price).toLocaleString("id-ID")
            : "";

        // Otomatis beri titik ribuan saat mengetik
        priceInput.addEventListener("input", function() {
            const value = parsePrice(priceInput.value);
            priceInput.value = value === null
                ? ""
                : value.toLocaleString("id-ID");
        });

        priceWrap.append(currency, priceInput);

        const removeButton = document.createElement("button");
        removeButton.type = "button";
        removeButton.className = "menu-item-remove";
        removeButton.textContent = "×";
        removeButton.setAttribute("aria-label", "Hapus menu");

        removeButton.addEventListener("click", function() {
            row.remove();

            // Selalu sisakan satu baris kosong
            if (menuContainer.children.length === 0) {
                addMenuRow();
            }
        });

        row.append(nameInput, priceWrap, removeButton);
        menuContainer.appendChild(row);

        return nameInput;
    }

    // Ambil isi semua baris menu. Baris yang kosong dilewati.
    // Mengembalikan null kalau ada harga tanpa nama menu.
    function collectMenuItems() {
        const items = [];
        let invalid = false;

        menuContainer.querySelectorAll(".menu-item-row").forEach(function(row) {
            const menuName = row.querySelector(".menu-item-name").value.trim();
            const price = parsePrice(row.querySelector(".menu-item-price").value);

            if (!menuName && price === null) return;

            if (!menuName) {
                invalid = true;
                return;
            }

            items.push({ menu_name: menuName, price: price });
        });

        return invalid ? null : items;
    }

    addMenuButton.addEventListener("click", function() {
        addMenuRow().focus();
    });


    // ---------- FOTO ----------

    function remainingPhotoSlots() {
        const kept = existingPhotos.length - photosToDelete.size;
        return Math.max(0, MAX_REVIEW_PHOTOS - kept);
    }

    function updatePhotoHint() {
        const slots = remainingPhotoSlots();

        photoHint.textContent = slots > 0
            ? `Kamu bisa menambah ${slots} foto lagi ♡`
            : "Sudah 5 foto. Hapus foto lama dulu untuk menambah ♡";

        photoInput.disabled = slots === 0;
    }

    function renderExistingPhotos() {
        existingContainer.innerHTML = "";

        if (existingPhotos.length === 0) {
            existingGroup.style.display = "none";
            return;
        }

        existingGroup.style.display = "block";

        existingPhotos.forEach(function(photo) {
            const item = document.createElement("div");
            item.className = "existing-photo-item";

            const marked = photosToDelete.has(photo.id);

            if (marked) {
                item.classList.add("marked-delete");
            }

            const img = document.createElement("img");
            img.src = getReviewPhotoUrl(photo.photo_url);
            img.alt = "Foto review";

            const button = document.createElement("button");
            button.type = "button";
            button.className = "existing-photo-remove";
            button.textContent = marked ? "Batal" : "Hapus";

            button.addEventListener("click", function() {
                if (photosToDelete.has(photo.id)) {
                    photosToDelete.delete(photo.id);
                } else {
                    photosToDelete.add(photo.id);
                }

                renderExistingPhotos();
                updatePhotoHint();
            });

            item.append(img, button);
            existingContainer.appendChild(item);
        });
    }

    function getNewPhotoFiles() {
        return Array.from(photoInput.files).slice(0, remainingPhotoSlots());
    }

    photoInput.addEventListener("change", function() {
        photoPreview.innerHTML = "";

        const allFiles = Array.from(photoInput.files);
        const files = getNewPhotoFiles();

        if (allFiles.length > files.length) {
            alert(`Maksimal ${MAX_REVIEW_PHOTOS} foto per review. ` +
                `Hanya ${files.length} foto pertama yang dipakai ♡`);
        }

        files.forEach(function(file) {
            const img = document.createElement("img");
            img.src = URL.createObjectURL(file);
            img.alt = "Preview foto";
            photoPreview.appendChild(img);
        });
    });


    // ---------- MODE EDIT ----------

    if (reviewId) {
        const { data: review, error } = await supabaseClient
            .from("reviews")
            .select("*, review_photos(id, photo_url, created_at), review_items(id, menu_name, price, created_at)")
            .eq("id", reviewId)
            .maybeSingle();

        if (error || !review) {
            console.error(error);
            alert("Review tidak ditemukan ♡");
            goToRestaurant(restaurantId);
            return;
        }

        if (review.user_id !== identity.user.id) {
            alert("Kamu hanya bisa mengedit review milikmu sendiri ♡");
            goToRestaurant(restaurantId);
            return;
        }

        editingReview = review;

        existingPhotos = (review.review_photos || [])
            .slice()
            .sort(function(a, b) {
                return new Date(a.created_at) - new Date(b.created_at);
            });

        document.title = "Edit Review — Satu Meja";
        document.getElementById("review-page-title").textContent =
            "Edit Review ♡";

        reviewTextInput.value = review.review_text || "";
        visitDateInput.value = getReviewDate(review);
        setRating(Number(review.rating) || 0);
        submitButton.textContent = "Simpan Perubahan ♡";

        renderExistingPhotos();

        (review.review_items || [])
            .slice()
            .sort(function(a, b) {
                return new Date(a.created_at) - new Date(b.created_at);
            })
            .forEach(function(item) {
                addMenuRow(item.menu_name, item.price);
            });
    }

    // Kalau belum ada menu sama sekali, tampilkan satu baris kosong
    if (menuContainer.children.length === 0) {
        addMenuRow();
    }

    updatePhotoHint();


    // ---------- SIMPAN ----------

    form.addEventListener("submit", async function(event) {
        event.preventDefault();

        const visitDate = visitDateInput.value;

        if (!visitDate) {
            alert("Pilih tanggal kunjungannya dulu ya ♡");
            visitDateInput.focus();
            return;
        }

        if (visitDate > getTodayDateString()) {
            alert("Tanggalnya belum terjadi nih ♡");
            visitDateInput.focus();
            return;
        }

        if (selectedRating < 1 || selectedRating > 5) {
            alert("Jangan lupa kasih rating dulu ♡");
            return;
        }

        const text = reviewTextInput.value.trim();

        if (!text) {
            alert("Tulis review kamu dulu ya ♡");
            return;
        }

        const menuItems = collectMenuItems();

        if (menuItems === null) {
            alert("Ada harga yang belum diisi nama menunya ♡");
            return;
        }

        setButtonLoading(submitButton, true, "Menyimpan...");

        // Dipakai untuk membatalkan review baru kalau langkah berikutnya gagal
        let savedReviewId = null;

        try {
            // 1. Simpan review

            if (editingReview) {
                const { error } = await supabaseClient
                    .from("reviews")
                    .update({
                        rating: selectedRating,
                        review_text: text,
                        visited_at: visitDate
                    })
                    .eq("id", editingReview.id);

                if (error) throw error;

                savedReviewId = editingReview.id;

            } else {
                const { data, error } = await supabaseClient
                    .from("reviews")
                    .insert({
                        restaurant_id: restaurantId,
                        user_id: identity.user.id,
                        user_name: identity.name,
                        rating: selectedRating,
                        review_text: text,
                        visited_at: visitDate
                    })
                    .select("id")
                    .single();

                if (error) throw error;

                savedReviewId = data.id;
            }

            // 1b. Tanggal review otomatis dicatat sebagai check-in.
            //     Kalau gagal, review tetap tersimpan.
            try {
                await addVisit(restaurantId, visitDate);
            } catch (visitError) {
                console.warn("Check-in otomatis gagal:", visitError);
            }

            // 2. Simpan menu & harga
            //    (saat edit: menu lama dihapus dulu, lalu diganti yang baru)
            if (editingReview) {
                const { error: deleteMenuError } = await supabaseClient
                    .from("review_items")
                    .delete()
                    .eq("review_id", savedReviewId);

                if (deleteMenuError) throw deleteMenuError;
            }

            if (menuItems.length > 0) {
                const { error: menuError } = await supabaseClient
                    .from("review_items")
                    .insert(menuItems.map(function(item) {
                        return {
                            review_id: savedReviewId,
                            menu_name: item.menu_name,
                            price: item.price
                        };
                    }));

                if (menuError) throw menuError;
            }

            // 3. Hapus foto lama yang ditandai
            const removed = existingPhotos.filter(function(photo) {
                return photosToDelete.has(photo.id);
            });

            await deleteReviewPhotos(removed);

            // 4. Upload foto baru
            const files = getNewPhotoFiles();
            let failedUploads = 0;

            for (const file of files) {
                try {
                    const path = await uploadImage(
                        REVIEW_PHOTO_BUCKET,
                        identity.user.id,
                        file
                    );

                    const { error: photoError } = await supabaseClient
                        .from("review_photos")
                        .insert({
                            review_id: savedReviewId,
                            photo_url: path
                        });

                    if (photoError) throw photoError;

                } catch (error) {
                    console.error("Foto gagal disimpan:", error);
                    failedUploads++;
                }
            }

            if (failedUploads > 0) {
                alert(`Review tersimpan, tapi ${failedUploads} foto gagal diunggah ♡`);
            } else {
                alert("Review berhasil disimpan ♡");
            }

            goToRestaurant(restaurantId);

        } catch (error) {
            console.error("Review gagal disimpan:", error);

            // Review BARU yang terlanjur tersimpan dibatalkan,
            // supaya tidak dobel saat kamu mencoba simpan lagi.
            if (!editingReview && savedReviewId) {
                const { error: rollbackError } = await supabaseClient
                    .from("reviews")
                    .delete()
                    .eq("id", savedReviewId);

                if (rollbackError) {
                    console.error("Gagal membatalkan review:", rollbackError);
                }
            }

            alert("Review gagal disimpan ♡");
            setButtonLoading(submitButton, false);
        }
    });
}


// =====================================================
// 15. MENJALANKAN HALAMAN YANG SEDANG DIBUKA
// =====================================================

document.addEventListener("DOMContentLoaded", function() {
    if (!hasSupabaseClient()) {
        console.error("Supabase belum terhubung. Cek supabase.js.");
    }

    if (document.getElementById("login-form")) {
        initLoginPage();
    }

    if (document.getElementById("reset-password-form")) {
        initResetPasswordPage();
    }

    if (document.getElementById("restaurant-list")) {
        initDashboardPage();
    }

    if (document.getElementById("restaurant-detail")) {
        initRestaurantDetailPage();
    }

    if (document.getElementById("restaurant-form")) {
        initRestaurantFormPage();
    }

    if (document.getElementById("review-form")) {
        initReviewPage();
    }
});
