export interface AuthConfig {
  username: string;
  passwordHash: string; // Stored in plain or hashed for simplicity in local storage
  hp: string;
  email: string;
  hasFingerprint: boolean;
  fingerprintCredentialId?: string;
}

const AUTH_STORAGE_KEY = 'catatan_keuangan_auth_config_v1';
const AUTH_LOGGED_IN_KEY = 'catatan_keuangan_logged_in_v1';

export function loadAuthConfig(): AuthConfig {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) {
      const defaultCfg: AuthConfig = {
        username: 'admin',
        passwordHash: 'admin',
        hp: '081234567890',
        email: 'admin.selaawi@disdik.garut.go.id',
        hasFingerprint: true,
      };
      saveAuthConfig(defaultCfg);
      return defaultCfg;
    }
    const parsed = JSON.parse(raw);
    return {
      username: typeof parsed.username === 'string' && parsed.username.trim() ? parsed.username.trim() : 'admin',
      passwordHash: typeof parsed.passwordHash === 'string' && parsed.passwordHash ? parsed.passwordHash : 'admin',
      hp: typeof parsed.hp === 'string' ? parsed.hp : '081234567890',
      email: typeof parsed.email === 'string' ? parsed.email : 'admin.selaawi@disdik.garut.go.id',
      hasFingerprint: Boolean(parsed.hasFingerprint),
      fingerprintCredentialId: typeof parsed.fingerprintCredentialId === 'string' ? parsed.fingerprintCredentialId : undefined,
    };
  } catch {
    return {
      username: 'admin',
      passwordHash: 'admin',
      hp: '081234567890',
      email: 'admin.selaawi@disdik.garut.go.id',
      hasFingerprint: true,
    };
  }
}

export function saveAuthConfig(config: AuthConfig): void {
  try {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(config));
  } catch {}
}

export interface UserProfile {
  nama: string;
  nip: string;
  hp: string;
  email: string;
  alamat: string;
  foto: string; // Base64 data URL or empty
}

const USER_PROFILE_STORAGE_KEY = 'catatan_keuangan_user_profile_v1';

export function loadUserProfile(): UserProfile {
  try {
    const raw = localStorage.getItem(USER_PROFILE_STORAGE_KEY);
    const auth = loadAuthConfig();
    if (!raw) {
      const defaultProf: UserProfile = {
        nama: 'Ropidin Nugraha, S.Pd',
        nip: '19850712 201001 1 008',
        hp: auth.hp || '081234567890',
        email: auth.email || 'ropidinnugraha@gmail.com',
        alamat: 'Kecamatan Selaawi, Kabupaten Garut, Jawa Barat',
        foto: '',
      };
      saveUserProfile(defaultProf);
      return defaultProf;
    }
    const parsed = JSON.parse(raw);
    return {
      nama:
        typeof parsed.nama === 'string' && parsed.nama.trim()
          ? parsed.nama.trim()
          : 'Ropidin Nugraha, S.Pd',
      nip: typeof parsed.nip === 'string' ? parsed.nip : '19850712 201001 1 008',
      hp: typeof parsed.hp === 'string' ? parsed.hp : auth.hp || '081234567890',
      email: typeof parsed.email === 'string' ? parsed.email : auth.email || 'ropidinnugraha@gmail.com',
      alamat:
        typeof parsed.alamat === 'string'
          ? parsed.alamat
          : 'Kecamatan Selaawi, Kabupaten Garut, Jawa Barat',
      foto: typeof parsed.foto === 'string' ? parsed.foto : '',
    };
  } catch {
    return {
      nama: 'Ropidin Nugraha, S.Pd',
      nip: '19850712 201001 1 008',
      hp: '081234567890',
      email: 'ropidinnugraha@gmail.com',
      alamat: 'Kecamatan Selaawi, Kabupaten Garut, Jawa Barat',
      foto: '',
    };
  }
}

export function saveUserProfile(profile: UserProfile): void {
  try {
    localStorage.setItem(USER_PROFILE_STORAGE_KEY, JSON.stringify(profile));
    // Keep auth credentials in sync for HP & Email
    const auth = loadAuthConfig();
    saveAuthConfig({
      ...auth,
      hp: profile.hp,
      email: profile.email,
    });
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('user-profile-updated'));
    }
  } catch {}
}

/**
 * Resizes and compresses an uploaded image file (JPG, JPEG, PNG) into a lightweight Data URL
 */
export function processImageFile(file: File, maxSize: number = 256): Promise<string> {
  return new Promise((resolve, reject) => {
    const validExtensions = ['image/jpeg', 'image/jpg', 'image/png'];
    const nameLower = file.name.toLowerCase();
    const isValidFormat =
      validExtensions.includes(file.type.toLowerCase()) ||
      nameLower.endsWith('.jpg') ||
      nameLower.endsWith('.jpeg') ||
      nameLower.endsWith('.png');

    if (!isValidFormat) {
      reject(new Error('Format file tidak didukung. Harap gunakan format JPG, JPEG, atau PNG.'));
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxSize) {
            height = Math.round((height * maxSize) / width);
            width = maxSize;
          }
        } else {
          if (height > maxSize) {
            width = Math.round((width * maxSize) / height);
            height = maxSize;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(e.target?.result as string);
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        const outputMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        const dataUrl = canvas.toDataURL(outputMime, 0.88);
        resolve(dataUrl);
      };
      img.onerror = () => reject(new Error('Gagal memuat gambar dari penyimpanan.'));
      img.src = e.target?.result as string;
    };
    reader.onerror = () => reject(new Error('Gagal membaca file dari penyimpanan lokal.'));
    reader.readAsDataURL(file);
  });
}

export function isUserLoggedIn(): boolean {
  try {
    // Clear any legacy persistent login key in localStorage so sessions do not linger across app restarts
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(AUTH_LOGGED_IN_KEY);
    }
    if (typeof sessionStorage === 'undefined') return false;
    return sessionStorage.getItem(AUTH_LOGGED_IN_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setUserLoggedIn(loggedIn: boolean): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(AUTH_LOGGED_IN_KEY);
    }
    if (typeof sessionStorage !== 'undefined') {
      if (loggedIn) {
        sessionStorage.setItem(AUTH_LOGGED_IN_KEY, 'true');
      } else {
        sessionStorage.removeItem(AUTH_LOGGED_IN_KEY);
      }
    }
  } catch {}
}
