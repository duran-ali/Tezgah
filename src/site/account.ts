import { el } from '../ui/dom';
import { explain, Problem, USERNAME } from './backend';
import { nextRank, rank } from './points';
import type { Session } from './session';

type View = 'in' | 'up' | 'reset' | 'me' | 'delete' | 'sent' | 'closed';

/** Sign-in, sign-up and the account itself, in one dialog. */
export class Account {
  private readonly box = el('dialog.account', { 'aria-label': 'Hesap' });
  private view: View = 'in';
  private note = '';

  constructor(root: HTMLElement, private readonly s: Session) {
    root.append(this.box);
    // A click on the dimmed page lands on the dialog element itself.
    this.box.addEventListener('pointerdown', (e) => {
      const b = this.box.getBoundingClientRect(); // its own border and scroll bar count as inside
      if (e.target === this.box && (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)) this.box.close();
    });
    s.onChange(() => {
      if (this.box.open && s.me && (this.view === 'in' || this.view === 'up')) this.box.close();
      else if (this.box.open && this.view === 'me') this.draw();
    });
  }

  open(view: View = this.s.me ? 'me' : 'in') { this.view = view; this.note = ''; this.draw(); if (!this.box.open) this.box.showModal(); this.box.querySelector('input')?.focus(); }
  private go(view: View) { this.open(view); }

  private draw() {
    const close = el('button.close', { type: 'button', 'aria-label': 'Kapat', onclick: () => this.box.close() }, '×');
    this.box.replaceChildren(el('div', {}, close, ...(this.s.backend.mode === 'off' ? this.soon() : this[this.view]())));
  }
  private soon() {
    if (this.s.backend.broken) return [el('h2', {}, 'Hesaplara ulaşılamıyor'), el('p', {}, 'Bağlantınızı kontrol edip sayfayı yenileyin. Tamamlanan mekanizmalar bu sırada tarayıcıda saklanır.')];
    return [el('h2', {}, 'Üyelik yakında'), el('p', {}, 'Üyelik henüz açılmadı. Tamamlanan mekanizmalar tarayıcıda saklanır ve üyelik açıldığında hesabınıza aktarılır.')];
  }

  private field(label: string, name: string, more: Record<string, unknown>, hint?: string) {
    return el('label', {}, el('span', {}, label), el('input', { name, required: true, ...more }), hint ? el('small', {}, hint) : null);
  }
  private form(button: string, fields: HTMLElement[], run: (f: Record<string, string>) => Promise<void>) {
    const err = el('p.error', { role: 'alert', hidden: true }), b = el('button.primary', { type: 'submit' }, button);
    const f = el('form', { onsubmit: async (e: SubmitEvent) => {
      e.preventDefault(); err.hidden = true; b.disabled = true;
      try { await run(Object.fromEntries([...new FormData(f)].map(([k, v]) => [k, String(v)]))); } catch (x) { err.textContent = explain(x).message; err.hidden = false; }
      b.disabled = false;
    } }, ...fields, err, b);
    return f;
  }
  private link(text: string, to: View) { return el('button.link', { type: 'button', onclick: () => this.go(to) }, text); }
  private readonly email = () => this.field('E-posta', 'email', { type: 'email', autocomplete: 'email' });
  private readonly pass = (label: string, fresh: boolean) => this.field(label, 'password', { type: 'password', autocomplete: fresh ? 'new-password' : 'current-password', ...(fresh ? { minLength: 8 } : {}) }, fresh ? 'En az 8 karakter.' : undefined);

  private in() {
    return [el('h2', {}, 'Giriş yap'),
      this.form('Giriş yap', [this.email(), this.pass('Şifre', false)], (f) => this.s.backend.signIn(f.email!.trim(), f.password!)),
      el('p.links', {}, this.link('Yeni hesap oluştur', 'up'), this.link('Şifreyi yenile', 'reset'))];
  }
  private up() {
    const n = this.s.points;
    return [el('h2', {}, 'Kayıt ol'), n ? el('p', {}, `Bu tarayıcıda biriken ${n} puan hesabınıza aktarılır.`) : null,
      this.form('Kayıt ol', [
        this.field('Kullanıcı adı', 'username', { autocomplete: 'username', minLength: 3, maxLength: 20 }, 'Yorumlarda ve ustalar listesinde görünür. Harf, rakam ve alt çizgi.'),
        this.email(), this.pass('Şifre', true),
      ], async (f) => {
        const name = f.username!.trim();
        if (!USERNAME.test(name)) throw new Problem('Kullanıcı adı 3 ile 20 karakter arasında olmalı, yalnızca harf, rakam ve alt çizgi içermelidir.');
        await this.s.backend.signUp(name, f.email!.trim(), f.password!);
      }),
      el('p.small', {}, 'E-posta adresi yalnızca giriş için kullanılır ve kimseye gösterilmez. Hesap istenildiği an silinebilir.'),
      el('p.links', {}, this.link('Mevcut hesapla giriş yap', 'in'))].filter((x) => x !== null);
  }
  private sent() { return [el('h2', { tabIndex: -1 }, 'E-postanızı kontrol edin'), el('p', {}, `${this.note} adresiyle kayıtlı bir hesap varsa bir bağlantı gönderilmiştir. Yeni şifre bu bağlantıdan belirlenir, ardından buradan giriş yapılır. Posta gelmezse gereksiz posta klasörü de kontrol edilmelidir.`), el('p.links', {}, this.link('Girişe dön', 'in'))]; }
  private reset() {
    return [el('h2', {}, 'Şifre yenileme'), el('p', {}, 'E-posta adresinize yeni şifre belirlemeniz için bir bağlantı gönderilir.'),
      this.form('Bağlantı gönder', [this.email()], async (f) => { await this.s.backend.sendReset(f.email!.trim()); this.note = f.email!.trim(); this.view = 'sent'; this.draw(); this.box.querySelector('h2')?.focus(); }),
      el('p.links', {}, this.link('Girişe dön', 'in'))];
  }
  private me() {
    const { s } = this, p = s.points, up = nextRank(p);
    return [el('h2', {}, s.me?.username ?? 'Hesap'),
      el('p', {}, `${rank(p).name}, ${p} puan.${up ? ` ${up.name} seviyesi için ${up.from - p} puan daha gerekiyor.` : ''}`),
      el('p.links', {}, el('button.primary', { type: 'button', onclick: async () => { await s.backend.signOut(); this.box.close(); } }, 'Çıkış yap'), s.me?.admin ? el('button.link', { type: 'button', onclick: () => { this.box.close(); location.hash = 'yonetici'; } }, 'Yönetici sayfası') : null, this.link('Hesabı sil', 'delete'))];
  }
  /** Somebody without the right opened the admin page. Its owner finds here what to write down to get in. */
  private closed() {
    return [el('h2', {}, 'Yöneticilere özel'), el('p', {}, 'Bu sayfa yalnızca site yöneticilerine açıktır. Yetki, Firestore\'da admins koleksiyonuna belge kimliği aşağıdaki kod olan bir belge eklenerek verilir. Ardından sayfa yenilenmelidir.'),
      el('p', {}, el('code', {}, this.s.me?.id ?? '')), el('p.links', {}, this.link('Hesaba dön', 'me'))];
  }
  private delete() {
    return [el('h2', {}, 'Hesabı sil'), el('p', {}, 'Puanlar, yorumlar ve kullanıcı adı kalıcı olarak silinir. Atölyedeki montajlar bu tarayıcıda kalır.'),
      this.form('Hesabı kalıcı olarak sil', [this.pass('Şifre', false)], async (f) => { await this.s.backend.deleteAccount(f.password!); this.box.close(); }),
      el('p.links', {}, this.link('Vazgeç', 'me'))];
  }
}
