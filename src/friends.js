import { translateAllVisibleText } from './i18n.js';

export class FriendsModal {
  constructor() {
    this._el = null;
    this._wsListener = null;
  }

  async open() {
    const overlay = document.createElement('div');
    overlay.className = 'dd-lb-overlay';
    overlay.style.zIndex = '1250';

    const modal = document.createElement('div');
    modal.className = 'dd-lb-modal';
    modal.innerHTML = `
      <h2>👥 Друзья</h2>
      
      <div class="friends-section">
        <div class="friends-my-code">
          <span class="friends-label">Твой код друга:</span>
          <code class="friends-code" id="my-friend-code">DDS-XXXX</code>
          <button class="friends-copy-btn" id="btn-copy-code">📋 Скопировать</button>
        </div>
      </div>

      <div class="friends-section">
        <input type="text" 
               class="friends-input" 
               id="friend-code-input" 
               placeholder="Введи код друга (DDS-XXXX) или никнейм">
        <button class="friends-add-btn" id="btn-add-friend">+ Добавить</button>
      </div>

      <div class="friends-section" id="incoming-requests-section" style="display: none;">
        <h3 class="friends-subtitle">Входящие заявки</h3>
        <div class="friends-list" id="incoming-list"></div>
      </div>

      <div class="friends-section">
        <h3 class="friends-subtitle">Друзья</h3>
        <div class="friends-list" id="friends-list"></div>
      </div>

      <button class="dd-lb-close-btn" id="btn-close-friends">Закрыть</button>
    `;

    overlay.appendChild(modal);
    document.body.appendChild(overlay);
    this._el = overlay;

    this.injectStyles();
    translateAllVisibleText();
    await this.loadData();

    modal.querySelector('#btn-copy-code').addEventListener('click', () => {
      const code = modal.querySelector('#my-friend-code').textContent;
      navigator.clipboard.writeText(code).then(() => {
        const btn = modal.querySelector('#btn-copy-code');
        const orig = btn.textContent;
        btn.textContent = '✅ Скопировано';
        setTimeout(() => { btn.textContent = orig; }, 2000);
      });
    });

    modal.querySelector('#btn-add-friend').addEventListener('click', async () => {
      const input = modal.querySelector('#friend-code-input');
      const codeOrNick = input.value.trim();
      
      if (!codeOrNick) return;

      const api = window.pywebview?.api;
      if (!api || !api.send_friend_request) {
        this.showToast('API недоступен (требуется desktop-версия игры)', 'error');
        return;
      }

      try {
        const result = await api.send_friend_request(codeOrNick);
        if (result.success) {
          input.value = '';
          this.showToast('✅ Заявка отправлена!', 'success');
          await this.loadData();
        } else {
          this.showToast(result.error || 'Ошибка при отправке заявки', 'error');
        }
      } catch (e) {
        this.showToast('Ошибка при отправке заявки', 'error');
      }
    });

    modal.querySelector('#btn-close-friends').addEventListener('click', () => this.close());

    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        this.close();
        window.removeEventListener('keydown', handleEsc);
      }
    };
    window.addEventListener('keydown', handleEsc);

    this._refreshListener = () => { if (this._el) this.loadData(); };
    window.addEventListener('friends-refresh', this._refreshListener);
    this.setupWebSocketListener();
  }

  setupWebSocketListener() {
    if (this._wsListener) return;
    
    const api = window.pywebview?.api;
    if (!api || !api.on_friend_request) return;
    
    this._wsListener = api.on_friend_request((data) => {
      this.showToast(`👥 Заявка в друзья от ${data.nickname}!`, 'success');
      this.loadData();
      
      const badge = document.querySelector('#btn-friends .friends-badge');
      if (badge) {
        const count = parseInt(badge.textContent || '0', 10);
        badge.textContent = String(count + 1);
        badge.style.display = 'flex';
      }
    });
  }

  async loadData() {
    const api = window.pywebview?.api;
    if (!api || !api.get_friends_data) {
      console.error('[FRIENDS] API or get_friends_data not available');
      return;
    }

    try {
      console.log('[FRIENDS] Loading data...');
      const data = await api.get_friends_data();
      console.log('[FRIENDS] Data loaded:', data);
      
      const modal = this._el.querySelector('.dd-lb-modal');
      modal.querySelector('#my-friend-code').textContent = data.my_code || 'DDS-XXXX';

      const incomingSection = modal.querySelector('#incoming-requests-section');
      const incomingList = modal.querySelector('#incoming-list');
      
      if (data.incoming_requests && data.incoming_requests.length > 0) {
        incomingSection.style.display = 'block';
        incomingList.innerHTML = '';
        
        for (const req of data.incoming_requests) {
          const item = document.createElement('div');
          item.className = 'friends-request-item';
          
          const nickDisplay = req.nickname || 'Без имени';
          const recordDisplay = req.best_distance ? `Рекорд: ${req.best_distance}m` : '';
          
          item.innerHTML = `
            <div class="friends-info">
              <span class="friends-nick">${nickDisplay}</span>
              ${recordDisplay ? `<span class="friends-stats">${recordDisplay}</span>` : ''}
            </div>
            <button class="friends-accept-btn" data-from-id="${req.from_id}">Принять</button>
            <button class="friends-decline-btn" data-from-id="${req.from_id}">Отклонить</button>
          `;
          
          const acceptBtn = item.querySelector('.friends-accept-btn');
          const declineBtn = item.querySelector('.friends-decline-btn');
          
          const fromIdStr = String(req.from_id);
          
          acceptBtn.addEventListener('click', async () => {
            console.log('[FRIENDS] Accept clicked, from_id:', fromIdStr);
            acceptBtn.disabled = true;
            declineBtn.disabled = true;
            try {
              const result = await window.pywebview.api.respond_friend_request(fromIdStr, true);
              console.log('[FRIENDS] Accept result:', result);
              this.showToast('✅ Друг добавлен!', 'success');
              await this.loadData();
            } catch (err) {
              console.error('[FRIENDS] Accept error:', err);
              this.showToast('Ошибка при добавлении друга', 'error');
              acceptBtn.disabled = false;
              declineBtn.disabled = false;
            }
          });
          
          declineBtn.addEventListener('click', async () => {
            console.log('[FRIENDS] Decline clicked, from_id:', fromIdStr);
            acceptBtn.disabled = true;
            declineBtn.disabled = true;
            try {
              const result = await window.pywebview.api.respond_friend_request(fromIdStr, false);
              console.log('[FRIENDS] Decline result:', result);
              this.showToast('Заявка отклонена', 'success');
              await this.loadData();
            } catch (err) {
              console.error('[FRIENDS] Decline error:', err);
              this.showToast('Ошибка при отклонении заявки', 'error');
              acceptBtn.disabled = false;
              declineBtn.disabled = false;
            }
          });
          
          incomingList.appendChild(item);
        }
      } else {
        incomingSection.style.display = 'none';
      }

      translateAllVisibleText();

      const friendsList = modal.querySelector('#friends-list');
      friendsList.innerHTML = '';
      
      if (data.friends && data.friends.length > 0) {
        for (const friend of data.friends) {
          const item = document.createElement('div');
          item.className = 'friends-item';
          
          const onlineClass = friend.online ? 'online' : 'offline';
          const onlineIcon = friend.online ? '🟢 В сети' : '⚪ Не в сети';
          
          item.innerHTML = `
            <div class="friends-info">
              <span class="friends-nick">${friend.nickname || 'Без имени'}</span>
              <span class="friends-status ${onlineClass}">${onlineIcon}</span>
              <span class="friends-stats">Рекорд: ${friend.best_distance}m</span>
            </div>
            <button class="friends-remove-btn" data-friend-id="${friend.id}">🗑️ Удалить</button>
          `;
          
          item.querySelector('.friends-remove-btn').addEventListener('click', async (e) => {
            const friendId = e.target.dataset.friendId;
            if (confirm(`Удалить ${friend.nickname || 'друга'} из друзей?`)) {
              await window.pywebview.api.remove_friend(friendId);
              await this.loadData();
            }
          });
          
          friendsList.appendChild(item);
        }
      } else {
        friendsList.innerHTML = '<div class="friends-empty">Пока нет друзей</div>';
      }

      translateAllVisibleText();

    } catch (e) {
      console.error('[FRIENDS] Error loading data:', e);
      this.showToast('Ошибка загрузки данных друзей', 'error');
    }
  }

  injectStyles() {
    if (document.getElementById('friends-styles')) return;
    
    const style = document.createElement('style');
    style.id = 'friends-styles';
    style.textContent = `
      .friends-section { margin-bottom: 16px; }
      .friends-my-code { display: flex; align-items: center; gap: 10px; padding: 12px; background: rgba(15, 23, 42, 0.7); border-radius: 10px; }
      .friends-label { color: #9ca3af; font-size: 14px; }
      .friends-code { background: #ffb703; color: #111827; padding: 6px 12px; border-radius: 6px; font-weight: 700; font-family: monospace; font-size: 16px; }
      .friends-copy-btn { background: #4b5563; color: #fff; border: none; padding: 8px 16px; border-radius: 8px; cursor: pointer; font-weight: 700; transition: background 0.2s; }
      .friends-copy-btn:hover { background: #6b7280; }
      
      .friends-input { flex: 1; padding: 10px 14px; border-radius: 10px; border: 2px solid #ffb703; font-size: 15px; background: rgba(15, 23, 42, 0.7); color: #fff; }
      .friends-input:focus { outline: none; border-color: #fb8500; }
      .friends-add-btn { background: #ffb703; color: #111827; border: none; padding: 10px 20px; border-radius: 10px; cursor: pointer; font-weight: 700; margin-left: 10px; }
      .friends-add-btn:hover { background: #ffc93c; }
      
      .friends-subtitle { color: #ffb703; font-size: 18px; font-weight: 700; margin-bottom: 10px; text-align: center; }
      
      .friends-list { display: flex; flex-direction: column; gap: 8px; max-height: 300px; overflow-y: auto; }
      
      .friends-request-item, .friends-item { 
        display: flex; align-items: center; justify-content: space-between; gap: 12px;
        padding: 10px 14px; border-radius: 10px; background: rgba(15, 23, 42, 0.7); 
      }
      
      .friends-info { display: flex; align-items: center; gap: 10px; flex: 1; min-width: 0; }
      .friends-nick { font-weight: 600; color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      
      .friends-status { font-size: 13px; padding: 4px 8px; border-radius: 6px; background: rgba(75, 85, 99, 0.5); white-space: nowrap; }
      .friends-status.online { color: #4ade80; }
      .friends-status.offline { color: #9ca3af; }
      
      .friends-stats { font-size: 13px; color: #9ca3af; white-space: nowrap; }
      
      .friends-accept-btn, .friends-decline-btn, .friends-remove-btn { 
        padding: 6px 12px; border-radius: 8px; border: none; cursor: pointer; font-weight: 700; font-size: 14px; white-space: nowrap;
      }
      
      .friends-accept-btn { background: #4ade80; color: #111827; }
      .friends-accept-btn:hover { background: #22c55e; }
      
      .friends-decline-btn, .friends-remove-btn { background: #ef4444; color: #fff; }
      .friends-decline-btn:hover, .friends-remove-btn:hover { background: #dc2626; }
      
      .friends-empty { text-align: center; color: #9ca3af; padding: 20px; font-size: 15px; }
      
      .dd-lb-close-btn { 
        width: 100%; margin-top: 14px; padding: 12px; border-radius: 10px; border: none; background: #4b5563; color: #fff; font-weight: 700; cursor: pointer;
      }
      .dd-lb-close-btn:hover { background: #6b7280; }

      .friends-badge { 
        position: absolute; top: -4px; right: -4px; min-width: 18px; height: 18px; border-radius: 9px;
        background: #ef4444; color: #fff; font-size: 12px; font-weight: 700; display: flex; align-items: center; justify-content: center; padding: 0 5px;
      }

      #btn-friends { position: relative; }
    `;
    
    document.head.appendChild(style);
  }

  showToast(message, type = 'info') {
    const existingToast = document.querySelector('.friends-toast');
    if (existingToast) existingToast.remove();

    const toast = document.createElement('div');
    toast.className = 'friends-toast';
    
    let emoji = '';
    let bgColor = '#1e293b';
    let borderColor = '#475569';
    
    if (type === 'success') {
      emoji = '✅ ';
      bgColor = '#065f46';
      borderColor = '#10b981';
    } else if (type === 'error') {
      emoji = '⚠️ ';
      bgColor = '#7f1d1d';
      borderColor = '#ef4444';
    }

    toast.innerHTML = `<span style="font-size: 20px;">${emoji}</span> ${message}`;
    
    Object.assign(toast.style, {
      position: 'fixed',
      top: '50%',
      left: '50%',
      transform: 'translate(-50%, -50%) scale(0.8)',
      background: bgColor,
      color: '#fff',
      padding: '16px 24px',
      borderRadius: '12px',
      fontSize: '16px',
      fontWeight: '700',
      zIndex: '9999',
      boxShadow: `0 8px 32px rgba(0, 0, 0, 0.5), inset 0 0 0 2px ${borderColor}`,
      border: `2px solid ${borderColor}`,
      display: 'flex',
      alignItems: 'center',
      gap: '8px',
      maxWidth: '400px',
      textAlign: 'center',
      animation: 'toastSlideIn 0.3s ease-out forwards'
    });

    const styleSheet = document.getElementById('friends-toast-styles');
    if (!styleSheet) {
      const style = document.createElement('style');
      style.id = 'friends-toast-styles';
      style.textContent = `
        @keyframes toastSlideIn {
          from {
            opacity: 0;
            transform: translate(-50%, -40%) scale(0.8);
          }
          to {
            opacity: 1;
            transform: translate(-50%, -50%) scale(1);
          }
        }
      `;
      document.head.appendChild(style);
    }

    document.body.appendChild(toast);

    setTimeout(() => {
      toast.style.animation = 'toastSlideIn 0.3s ease-out reverse forwards';
      setTimeout(() => toast.remove(), 300);
    }, 2500);
  }

  close() {
    if (this._refreshListener) {
      window.removeEventListener('friends-refresh', this._refreshListener);
      this._refreshListener = null;
    }
    if (this._el) {
      this._el.remove();
      this._el = null;
    }
  }
}