'use strict';

// Browser-only demo. Anyone with browser access can modify this data/roles.
window.Auth = (() => {
  const KEY = 'accounts';
  const SESSION = 'ux-account-id';
  const phone = value => String(value || '').replace(/\s/g, '');
  let resetPhone = null;
  let verifiedPhone = null;
  function read() {
    let value;
    try { value = JSON.parse(localStorage.getItem(KEY) || '[]'); }
    catch { throw new Error('Không đọc được tài khoản trên trình duyệt. Kiểm tra quyền lưu trữ.'); }
    if (!Array.isArray(value)) throw new Error('Không thể tải thông tin tài khoản. Vui lòng thử lại sau.');
    return value;
  }
  function save(accounts) {
    try { localStorage.setItem(KEY, JSON.stringify(accounts)); }
    catch { throw new Error('Không lưu được tài khoản. Kiểm tra quyền hoặc dung lượng trình duyệt.'); }
  }
  function validatePhone(value) {
    const result = phone(value);
    if (!/^0\d{9}$/.test(result)) throw new Error('Nhập số điện thoại gồm 10 chữ số, bắt đầu bằng 0.');
    return result;
  }
  function validatePassword(value) {
    if (typeof value !== 'string' || value.length < 6) throw new Error('Mật khẩu phải có ít nhất 6 ký tự.');
  }
  async function hash(password, salt) {
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({name:'PBKDF2',salt:new TextEncoder().encode(salt),iterations:100000,hash:'SHA-256'}, key, 256);
    return Array.from(new Uint8Array(bits), x => x.toString(16).padStart(2,'0')).join('');
  }
  async function passwordData(password) {
    validatePassword(password);
    const salt = crypto.randomUUID();
    return {salt,passwordHash:await hash(password,salt)};
  }
  const publicAccount = account => ({id:account.id,name:account.name,phone:account.phone,email:account.email || '',role:account.role});
  function current() {
    let id;
    try {
      id = localStorage.getItem(SESSION);
      if (!id) {
        id = sessionStorage.getItem(SESSION);
        if (id) localStorage.setItem(SESSION,id);
      }
      sessionStorage.removeItem(SESSION);
    } catch { return null; }
    const account = read().find(a => a.id === id);
    return account ? publicAccount(account) : null;
  }
  function signIn(account) {
    try { localStorage.setItem(SESSION,account.id);sessionStorage.removeItem(SESSION); }
    catch { throw new Error('Không lưu được phiên đăng nhập. Kiểm tra quyền trình duyệt.'); }
    return publicAccount(account);
  }
  async function init() {
    const accounts = read();
    if (!accounts.some(a => a.phone === '0300000000')) {
      const owner = {id:crypto.randomUUID(),name:'Chủ cửa hàng',phone:'0300000000',email:'',role:'owner',...await passwordData('admin123')};
      // Read again after hashing so initialization does not overwrite another tab's data.
      const latest = read();
      if (!latest.some(a=>a.phone===owner.phone)) save([...latest,owner]);
    }
    return current();
  }
  async function register(data) {
    const number = validatePhone(data.phone);
    const name = String(data.name || '').trim();
    if (!name) throw new Error('Nhập họ tên của bạn.');
    if (read().some(a=>a.phone===number)) throw new Error('Số điện thoại đã được đăng ký. Hãy đăng nhập hoặc khôi phục mật khẩu.');
    const credentials = await passwordData(data.password);
    const accounts = read();
    if (accounts.some(a=>a.phone===number)) throw new Error('Số điện thoại đã được đăng ký.');
    const account = {id:crypto.randomUUID(),name,phone:number,email:'',role:'customer',...credentials};
    save([...accounts,account]);
    return signIn(account);
  }
  async function login(data) {
    const number = validatePhone(data.phone);
    const account = read().find(a=>a.phone===number);
    if (!account || await hash(data.password,account.salt) !== account.passwordHash) throw new Error('Số điện thoại hoặc mật khẩu chưa đúng.');
    return signIn(account);
  }
  function logout() {
    try { localStorage.removeItem(SESSION);sessionStorage.removeItem(SESSION); } catch {}
    resetPhone = verifiedPhone = null;
  }
  function requestReset(number) {
    resetPhone = verifiedPhone = null;
    number = validatePhone(number);
    if (!read().some(a=>a.phone===number)) throw new Error('Số điện thoại chưa được đăng ký.');
    resetPhone = number;
    return number;
  }
  function verify(code) {
    if (!resetPhone) throw new Error('Hãy nhập số điện thoại cần khôi phục trước.');
    if (code !== '111111') throw new Error('Mã xác thực chưa đúng. Vui lòng kiểm tra và nhập lại.');
    verifiedPhone = resetPhone;
  }
  async function reset(password, confirmation) {
    if (!verifiedPhone) throw new Error('Bạn cần xác thực OTP trước khi đổi mật khẩu.');
    if (password !== confirmation) throw new Error('Hai mật khẩu chưa trùng khớp.');
    const number = verifiedPhone;
    const credentials = await passwordData(password);
    const accounts = read();
    const index = accounts.findIndex(a=>a.phone===number);
    if (index<0) throw new Error('Tài khoản không còn tồn tại.');
    accounts[index] = {...accounts[index],...credentials};
    save(accounts);
    resetPhone = verifiedPhone = null;
  }
  async function changePassword(data) {
    const active=current();
    if(!active)throw new Error('Vui lòng đăng nhập để đổi mật khẩu.');
    const account=read().find(a=>a.id===active.id);
    if(!account || await hash(data.currentPassword,account.salt)!==account.passwordHash)throw new Error('Mật khẩu hiện tại chưa đúng.');
    if(data.password!==data.confirm)throw new Error('Hai mật khẩu mới chưa trùng khớp.');
    if(data.password===data.currentPassword)throw new Error('Mật khẩu mới phải khác mật khẩu hiện tại.');
    const credentials=await passwordData(data.password);
    const accounts=read(),index=accounts.findIndex(a=>a.id===active.id);
    if(current()?.id!==active.id||index<0)throw new Error('Phiên đăng nhập đã thay đổi. Vui lòng thử lại.');
    if(accounts[index].passwordHash!==account.passwordHash)throw new Error('Mật khẩu vừa thay đổi. Vui lòng thử lại.');
    accounts[index]={...accounts[index],...credentials};save(accounts);
  }
  function updateProfile(data) {
    const account = current();
    if (!account) throw new Error('Vui lòng đăng nhập để cập nhật thông tin.');
    const name = String(data.name || '').trim();
    if (!name) throw new Error('Nhập họ tên của bạn.');
    const accounts = read();
    const index = accounts.findIndex(a=>a.id===account.id);
    if(index<0)throw new Error('Tài khoản không còn tồn tại. Vui lòng đăng nhập lại.');
    // Phone is the login identity; profile updates may only change the name.
    accounts[index] = {...accounts[index],name};
    save(accounts);
    return publicAccount(accounts[index]);
  }
  return Object.freeze({init,current,register,login,logout,requestReset,verify,reset,changePassword,updateProfile});
})();
