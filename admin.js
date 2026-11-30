'use strict';

const projectUrl = 'https://asnknmopvhricsmzkrjk.supabase.co';
const publishableKey = 'sb_publishable_o17bRN6CnseMIM68cSCQ9g_j-Fvmu7r';
const columns = 'id,title,category,pages,is_reading';

const pageHeading = document.querySelector('#page-heading');
const notice = document.querySelector('#notice');
const signInForm = document.querySelector('#sign-in-form');
const signInFields = document.querySelector('#sign-in-fields');
const bookForm = document.querySelector('#book-form');
const bookFields = document.querySelector('#book-fields');
const bookPicker = document.querySelector('#book-picker');
const signOut = document.querySelector('#sign-out');
const books = new Map();

function setNotice(message, isError = false) {
  notice.textContent = message;
  notice.toggleAttribute('data-error', isError);
}

function showSelectedBook() {
  const book = books.get(bookPicker.value);
  if (!book) return;

  bookForm.elements.title.value = book.title;
  bookForm.elements.category.value = book.category;
  bookForm.elements.pages.value = String(book.pages);
  bookForm.elements.is_reading.value = String(book.is_reading);
}

function showEditor(rows) {
  books.clear();
  const options = rows.map((book) => {
    const id = String(book.id);
    books.set(id, book);
    return new Option(book.title, id);
  });
  bookPicker.replaceChildren(...options);
  bookForm.hidden = !rows.length;
  signInForm.hidden = true;
  signOut.hidden = false;
  showSelectedBook();
  setNotice(rows.length ? '' : 'ยังไม่มีหนังสือให้แก้ไข');
  pageHeading.focus();
}

function showSignIn() {
  books.clear();
  bookPicker.replaceChildren();
  bookForm.reset();
  bookForm.hidden = true;
  signOut.hidden = true;
  signInForm.hidden = false;
  signInForm.elements.email.focus();
}

function initializeAdmin() {
  if (!window.supabase?.createClient) {
    setNotice('โหลดระบบเข้าสู่ระบบไม่สำเร็จ ลองรีเฟรชหน้าอีกครั้ง', true);
    return;
  }

  const client = window.supabase.createClient(projectUrl, publishableKey, {
    auth: { persistSession: false, detectSessionInUrl: false },
  });

  signInForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (signInFields.disabled) return;

    const credentials = new FormData(signInForm);
    signInForm.elements.password.value = '';
    signInFields.disabled = true;
    setNotice('กำลังเข้าสู่ระบบ…');

    try {
      const { error: loginError } = await client.auth.signInWithPassword({
        email: String(credentials.get('email')).trim(),
        password: String(credentials.get('password')),
      });
      if (loginError) {
        setNotice('เข้าสู่ระบบไม่สำเร็จ ตรวจสอบอีเมลและรหัสผ่านแล้วลองอีกครั้ง', true);
        return;
      }

      const { data: membership, error: membershipError } = await client
        .from('book_admins').select('user_id').maybeSingle();
      if (membershipError || !membership) {
        await client.auth.signOut({ scope: 'local' });
        setNotice(membershipError ? 'ตรวจสิทธิ์แอดมินไม่สำเร็จ ลองอีกครั้ง' : 'บัญชีนี้ไม่มีสิทธิ์แก้ไขชั้นหนังสือ', true);
        return;
      }

      const { data: rows, error } = await client.from('books').select(columns).order('id');
      if (error) {
        await client.auth.signOut({ scope: 'local' });
        setNotice('โหลดรายการหนังสือไม่สำเร็จ ลองเข้าสู่ระบบอีกครั้ง', true);
        return;
      }
      showEditor(rows);
    } catch {
      setNotice('เชื่อมต่อระบบแอดมินไม่สำเร็จ ลองอีกครั้ง', true);
    } finally {
      signInFields.disabled = false;
    }
  });

  bookPicker.addEventListener('change', () => {
    setNotice('');
    showSelectedBook();
  });

  bookForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (bookFields.disabled) return;

    const form = new FormData(bookForm);
    const id = bookPicker.value;
    const values = {
      title: String(form.get('title')).trim(),
      category: String(form.get('category')).trim(),
      pages: Number(form.get('pages')),
      is_reading: form.get('is_reading') === 'true',
    };
    if (!books.has(id) || !values.title || !values.category ||
        !Number.isInteger(values.pages) || values.pages < 1 || values.pages > 2147483647) {
      setNotice('กรอกชื่อ หมวดหมู่ และจำนวนหน้าให้ครบ', true);
      return;
    }

    bookFields.disabled = bookPicker.disabled = signOut.disabled = true;
    setNotice('กำลังบันทึก…');

    try {
      const { data: saved, error } = await client
        .from('books').update(values).eq('id', id).select(columns).single();
      if (error || !saved) {
        setNotice('บันทึกไม่สำเร็จ ลองอีกครั้งหรือตรวจสอบสิทธิ์แอดมิน', true);
        return;
      }
      if (!books.has(id)) return;

      books.set(id, saved);
      bookPicker.selectedOptions[0].textContent = saved.title;
      showSelectedBook();
      setNotice('บันทึกข้อมูลหนังสือแล้ว');
    } catch {
      setNotice('เชื่อมต่อเพื่อบันทึกไม่สำเร็จ ลองอีกครั้ง', true);
    } finally {
      bookFields.disabled = bookPicker.disabled = signOut.disabled = false;
    }
  });

  client.auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_OUT' && !signOut.hidden) {
      showSignIn();
      setNotice('ออกจากระบบแล้ว');
    }
  });

  signOut.addEventListener('click', async () => {
    signOut.disabled = true;
    try {
      const { error } = await client.auth.signOut({ scope: 'local' });
      if (error) {
        setNotice('ออกจากระบบไม่สำเร็จ ลองอีกครั้ง', true);
        return;
      }
      if (!signOut.hidden) showSignIn();
      setNotice('ออกจากระบบแล้ว');
    } catch {
      setNotice('ออกจากระบบไม่สำเร็จ ลองอีกครั้ง', true);
    } finally {
      signOut.disabled = false;
    }
  });

  signInFields.disabled = false;
}

initializeAdmin();
