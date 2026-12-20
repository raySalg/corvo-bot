const state = {
  guild: null,
  guilds: [],
  currentGuildId: null,
  membersLoaded: false,
  activeChannelId: null,
  canSend: false,
  messages: [],
  hasMore: false,
  loadingMessages: false,
  oldestId: null,
  loadToken: 0,
  sending: false,
};

const els = {
  app: document.getElementById('app'),
  authGate: document.getElementById('auth-gate'),
  authGateBanner: document.getElementById('auth-gate-banner'),
  authGateTitle: document.getElementById('auth-gate-title'),
  authGateMessage: document.getElementById('auth-gate-message'),
  authUserPill: document.getElementById('auth-user-pill'),
  authUserAvatar: document.getElementById('auth-user-avatar'),
  authUserName: document.getElementById('auth-user-name'),
  authLoginBtn: document.getElementById('auth-login-btn'),
  authLogoutBtn: document.getElementById('auth-logout-btn'),
  logoutBtn: document.getElementById('logout-btn'),
  backToHomeBtn: document.getElementById('back-to-home-btn'),
  guildsNav: document.getElementById('guilds-nav'),
  guildRailList: document.getElementById('guild-rail-list'),
  guildHomeBtn: document.getElementById('guild-home-btn'),
  guildRailTooltip: document.getElementById('guild-rail-tooltip'),
  tooltipName: document.querySelector('.floating-guild-tooltip-name'),
  tooltipMeta: document.querySelector('.floating-guild-tooltip-meta'),
  serverHeaderBtn: document.getElementById('server-header-btn'),
  guildName: document.getElementById('guild-name'),
  guildMemberCount: document.getElementById('guild-member-count'),
  guildIcon: document.getElementById('guild-icon'),
  guildSelect: document.getElementById('guild-select'),
  serverDropdownMenu: document.getElementById('server-dropdown-menu'),
  serverDropdownTitle: document.getElementById('server-dropdown-title'),
  serverDropdownList: document.getElementById('server-dropdown-list'),
  refreshGuildsBtn: document.getElementById('refresh-guilds-btn'),
  channelList: document.getElementById('channel-list'),
  botAvatar: document.getElementById('bot-avatar'),
  botName: document.getElementById('bot-name'),
  activeChannelName: document.getElementById('active-channel-name'),
  channelHeading: document.querySelector('.channel-heading'),
  connectionHint: document.getElementById('connection-hint'),
  messages: document.getElementById('messages'),
  messageList: document.getElementById('message-list'),
  messagesEmpty: document.getElementById('messages-empty'),
  messagesLoading: document.getElementById('messages-loading'),
  loadOlder: document.getElementById('load-older'),
  loadOlderBtn: document.getElementById('load-older-btn'),
  composer: document.getElementById('composer'),
  messageInput: document.getElementById('message-input'),
  sendBtn: document.getElementById('send-btn'),
  memberList: document.getElementById('member-list'),
  toast: document.getElementById('toast'),
  exportBtn: document.getElementById('export-btn'),
  exportModal: document.getElementById('export-modal'),
  exportForm: document.getElementById('export-form'),
  exportChannelLabel: document.getElementById('export-channel-label'),
  exportFrom: document.getElementById('export-from'),
  exportTo: document.getElementById('export-to'),
  exportSubmit: document.getElementById('export-submit'),
  toolsBtn: document.getElementById('tools-btn'),
  toolsModal: document.getElementById('tools-modal'),
  rpSettingsBtn: document.getElementById('rp-settings-btn'),
  rpSettingsModal: document.getElementById('rp-settings-modal'),
  rpHouseForm: document.getElementById('rp-house-form'),
  rpHouseId: document.getElementById('rp-house-id'),
  rpHouseName: document.getElementById('rp-house-name'),
  rpHouseRegion: document.getElementById('rp-house-region'),
  rpHouseLocationSearch: document.getElementById('rp-house-location-search'),
  rpHouseLocation: document.getElementById('rp-house-location'),
  rpHouseLord: document.getElementById('rp-house-lord'),
  rpHouseMotto: document.getElementById('rp-house-motto'),
  rpHouseSeat: document.getElementById('rp-house-seat'),
  rpHouseMaxSlots: document.getElementById('rp-house-max-slots'),
  rpHouseSlots: document.getElementById('rp-house-slots'),
  rpHouseRoleId: document.getElementById('rp-house-role-id'),
  rpHouseDescription: document.getElementById('rp-house-description'),
  rpHouseCrest: document.getElementById('rp-house-crest'),
  rpHouseCrestFile: document.getElementById('rp-house-crest-file'),
  rpHouseCrestPreview: document.getElementById('rp-house-crest-preview'),
  rpHouseCrestEmpty: document.getElementById('rp-house-crest-empty'),
  rpHouseCrestClear: document.getElementById('rp-house-crest-clear'),
  rpHouseSovereign: document.getElementById('rp-house-sovereign'),
  rpHouseIsRoyal: document.getElementById('rp-house-is-royal'),
  rpHousePlayable: document.getElementById('rp-house-playable'),
  rpHouseNoLord: document.getElementById('rp-house-no-lord'),
  rpHouseRequiresApproval: document.getElementById('rp-house-requires-approval'),
  rpHouseReset: document.getElementById('rp-house-reset'),
  rpHousesFilter: document.getElementById('rp-houses-filter'),
  rpHousesCount: document.getElementById('rp-houses-count'),
  rpHousesList: document.getElementById('rp-houses-list'),
  scheduleModal: document.getElementById('schedule-modal'),
  scheduleForm: document.getElementById('schedule-form'),
  scheduleEnabled: document.getElementById('schedule-enabled'),
  scheduleSources: document.getElementById('schedule-sources'),
  scheduleDestination: document.getElementById('schedule-destination'),
  scheduleDateFrom: document.getElementById('schedule-date-from'),
  scheduleDateTo: document.getElementById('schedule-date-to'),
  scheduleDateRange: document.getElementById('schedule-date-range'),
  scheduleDateMode: document.getElementById('schedule-date-mode'),
  scheduleDateTodayHint: document.getElementById('schedule-date-today-hint'),
  scheduleHour: document.getElementById('schedule-hour'),
  scheduleMinute: document.getElementById('schedule-minute'),
  scheduleDays: document.getElementById('schedule-days'),
  scheduleAiEnabled: document.getElementById('schedule-ai-enabled'),
  scheduleAiPrompt: document.getElementById('schedule-ai-prompt'),
  scheduleAiDestination: document.getElementById('schedule-ai-destination'),
  scheduleAiHour: document.getElementById('schedule-ai-hour'),
  scheduleAiMinute: document.getElementById('schedule-ai-minute'),
  scheduleAiDays: document.getElementById('schedule-ai-days'),
  scheduleStatus: document.getElementById('schedule-status'),
  scheduleSubmit: document.getElementById('schedule-submit'),
  scheduleRunNow: document.getElementById('schedule-run-now'),
  scheduleRunAiNow: document.getElementById('schedule-run-ai-now'),
  boatosModal: document.getElementById('boatos-modal'),
  boatosForm: document.getElementById('boatos-form'),
  boatosEnabled: document.getElementById('boatos-enabled'),
  boatosSources: document.getElementById('boatos-sources'),
  boatosSheetSources: document.getElementById('boatos-sheet-sources'),
  boatosDestination: document.getElementById('boatos-destination'),
  boatosMentionRole: document.getElementById('boatos-mention-role'),
  boatosDateFrom: document.getElementById('boatos-date-from'),
  boatosDateTo: document.getElementById('boatos-date-to'),
  boatosDateRange: document.getElementById('boatos-date-range'),
  boatosDateMode: document.getElementById('boatos-date-mode'),
  boatosDateTodayHint: document.getElementById('boatos-date-today-hint'),
  boatosPrompt: document.getElementById('boatos-prompt'),
  boatosHour: document.getElementById('boatos-hour'),
  boatosMinute: document.getElementById('boatos-minute'),
  boatosDays: document.getElementById('boatos-days'),
  boatosStatus: document.getElementById('boatos-status'),
  boatosSubmit: document.getElementById('boatos-submit'),
  boatosRunNow: document.getElementById('boatos-run-now'),
  messageModal: document.getElementById('message-modal'),
  messageForm: document.getElementById('message-form'),
  messageList: document.getElementById('message-list'),
  messageEnabled: document.getElementById('message-enabled'),
  messageChannel: document.getElementById('message-channel'),
  messageMentionRole: document.getElementById('message-mention-role'),
  messageDate: document.getElementById('message-date'),
  messageHour: document.getElementById('message-hour'),
  messageMinute: document.getElementById('message-minute'),
  messageContent: document.getElementById('message-content'),
  messageStatus: document.getElementById('message-status'),
  messageSubmit: document.getElementById('message-submit'),
  climateModal: document.getElementById('climate-modal'),
  climateForm: document.getElementById('climate-form'),
  climateEnabled: document.getElementById('climate-enabled'),
  climateDestination: document.getElementById('climate-destination'),
  climateSeason: document.getElementById('climate-season'),
  climatePromptExtra: document.getElementById('climate-prompt-extra'),
  climateHour: document.getElementById('climate-hour'),
  climateMinute: document.getElementById('climate-minute'),
  climateDays: document.getElementById('climate-days'),
  climateStatus: document.getElementById('climate-status'),
  climateSubmit: document.getElementById('climate-submit'),
  climateRunNow: document.getElementById('climate-run-now'),
};

let scrollLoadTimer = null;
let toastTimer = null;
let abortController = null;

function showToast(message, isError = false, { durationMs = 3800, variant = '' } = {}) {
  els.toast.textContent = message;
  els.toast.classList.toggle('error', isError);
  els.toast.classList.toggle('is-top-success', !isError && variant === 'top-success');
  els.toast.classList.remove('hidden');
  requestAnimationFrame(() => els.toast.classList.add('is-visible'));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.toast.classList.remove('is-visible');
    setTimeout(() => els.toast.classList.add('hidden'), 200);
  }, durationMs);
}

function setBusyHint(text) {
  els.connectionHint.textContent = text || '';
  els.connectionHint.classList.toggle('is-busy', Boolean(text));
}

function setLoadingOverlay(visible) {
  els.messagesLoading.classList.toggle('hidden', !visible);
}

function setButtonLoading(button, loading) {
  button.classList.toggle('is-loading', loading);
  button.disabled = loading || button.dataset.locked === '1';
}

async function api(path, options = {}) {
  let effectivePath = path;
  if (state.currentGuildId && !path.includes('guildId=') && !path.startsWith('/api/guilds')) {
    const sep = effectivePath.includes('?') ? '&' : '?';
    effectivePath = `${effectivePath}${sep}guildId=${encodeURIComponent(state.currentGuildId)}`;
  }

  const response = await fetch(effectivePath, {
    signal: options.signal,
    headers: {
      Accept: 'application/json',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
    ...options,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Erro HTTP ${response.status}`);
  }
  return data;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function linkify(text) {
  const escaped = escapeHtml(text);
  return escaped.replace(
    /(https?:\/\/[^\s<]+)/g,
    '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>',
  );
}

function formatTime(iso) {
  const date = new Date(iso);
  return date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function sameMinute(a, b) {
  if (!a || !b) return false;
  const da = new Date(a.createdAt);
  const db = new Date(b.createdAt);
  return a.author?.id === b.author?.id && Math.abs(da - db) < 5 * 60 * 1000;
}

function colorToCss(color) {
  if (color == null) return '#202225';
  return `#${Number(color).toString(16).padStart(6, '0')}`;
}

function renderEmbed(embed) {
  const fields = (embed.fields || [])
    .map(
      (field) => `
      <div class="embed-field">
        <div class="embed-field-name">${escapeHtml(field.name)}</div>
        <div class="embed-field-value">${linkify(field.value)}</div>
      </div>`,
    )
    .join('');

  return `
    <article class="embed">
      <div class="embed-bar" style="background:${colorToCss(embed.color)}"></div>
      <div class="embed-body">
        <div class="embed-layout">
          <div>
            ${embed.title ? `<h3 class="embed-title">${escapeHtml(embed.title)}</h3>` : ''}
            ${embed.description ? `<p class="embed-description">${linkify(embed.description)}</p>` : ''}
            ${fields ? `<div class="embed-fields">${fields}</div>` : ''}
            ${embed.footer?.text ? `<div class="embed-footer">${escapeHtml(embed.footer.text)}</div>` : ''}
          </div>
          ${embed.thumbnail ? `<img class="embed-thumb" src="${escapeHtml(embed.thumbnail)}" alt="" loading="lazy" />` : ''}
        </div>
        ${embed.image ? `<img class="embed-image" src="${escapeHtml(embed.image)}" alt="" loading="lazy" />` : ''}
      </div>
    </article>`;
}

function renderAttachments(attachments) {
  if (!attachments?.length) return '';
  return `<div class="attachments">${attachments
    .map((file) => {
      if (file.contentType?.startsWith('image/') || /\.(png|jpe?g|gif|webp)$/i.test(file.name || '')) {
        return `<img src="${escapeHtml(file.url)}" alt="${escapeHtml(file.name || 'imagem')}" loading="lazy" />`;
      }
      return `<a href="${escapeHtml(file.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(file.name || 'arquivo')}</a>`;
    })
    .join('')}</div>`;
}

function messageHtml(message, previous, { isNew = false } = {}) {
  const compact = sameMinute(previous, message);
  const authorName = escapeHtml(message.author?.displayName || message.author?.username || 'Desconhecido');
  const botClass = message.author?.bot ? ' bot' : '';
  const content = message.content ? `<div class="message-content">${linkify(message.content)}</div>` : '';
  const embeds = message.embeds?.length
    ? `<div class="embeds">${message.embeds.map(renderEmbed).join('')}</div>`
    : '';

  return `
    <article class="message${compact ? ' compact' : ''}${isNew ? ' is-new' : ''}" data-id="${escapeHtml(message.id)}">
      <div class="avatar-slot">
        <img src="${escapeHtml(message.author?.avatarUrl || '')}" alt="" loading="lazy" />
      </div>
      <div class="message-body">
        <div class="message-meta">
          <span class="author${botClass}">${authorName}</span>
          <time class="timestamp">${escapeHtml(formatTime(message.createdAt))}</time>
        </div>
        ${content}
        ${embeds}
        ${renderAttachments(message.attachments)}
      </div>
    </article>`;
}

function updateEmptyState() {
  if (!state.messages.length) {
    els.messagesEmpty.classList.remove('hidden');
    els.messagesEmpty.textContent = state.activeChannelId
      ? 'Nenhuma mensagem neste canal.'
      : 'Escolha um canal à esquerda para ver as mensagens.';
  } else {
    els.messagesEmpty.classList.add('hidden');
  }
  els.loadOlder.classList.toggle('hidden', !state.hasMore);
}

function renderMessages({ stickToBottom = false, preserveScroll = false, animate = false } = {}) {
  const scroller = els.messages;
  const previousHeight = scroller.scrollHeight;
  const previousTop = scroller.scrollTop;

  if (!state.messages.length) {
    els.messageList.innerHTML = '';
  } else {
    let html = '';
    for (let i = 0; i < state.messages.length; i += 1) {
      html += messageHtml(state.messages[i], state.messages[i - 1] || null);
    }
    els.messageList.innerHTML = html;
  }

  updateEmptyState();

  if (animate) {
    els.messageList.classList.remove('is-fading');
    // force reflow for replay
    void els.messageList.offsetWidth;
    els.messageList.classList.add('is-fading');
  }

  requestAnimationFrame(() => {
    if (preserveScroll) {
      scroller.scrollTop = scroller.scrollHeight - previousHeight + previousTop;
    } else if (stickToBottom) {
      scroller.scrollTop = scroller.scrollHeight;
    }
  });
}

function appendMessage(message) {
  const previous = state.messages[state.messages.length - 2] || null;
  const nearBottom = els.messages.scrollHeight - els.messages.scrollTop - els.messages.clientHeight < 120;
  els.messageList.insertAdjacentHTML('beforeend', messageHtml(message, previous, { isNew: true }));
  updateEmptyState();
  if (nearBottom) {
    els.messages.scrollTo({ top: els.messages.scrollHeight, behavior: 'smooth' });
  }
}

function setActiveChannelButton(channelId) {
  for (const button of els.channelList.querySelectorAll('.channel-btn')) {
    button.classList.toggle('active', button.dataset.channelId === channelId);
  }
}

function renderChannels(guild) {
  const parts = [];

  const pushChannels = (channels) => {
    for (const channel of channels) {
      const active = channel.id === state.activeChannelId ? ' active' : '';
      parts.push(`
        <button type="button" class="channel-btn${active}" data-channel-id="${escapeHtml(channel.id)}" data-channel-name="${escapeHtml(channel.name)}" data-can-send="${channel.canSend ? '1' : '0'}">
          <span class="hash">#</span>
          <span class="name">${escapeHtml(channel.name)}</span>
        </button>`);
    }
  };

  if (guild.uncategorized?.length) {
    parts.push(`<div class="category"><div class="category-name">Canais de texto</div>`);
    pushChannels(guild.uncategorized);
    parts.push('</div>');
  }

  for (const category of guild.categories || []) {
    parts.push(`<div class="category"><div class="category-name">${escapeHtml(category.name)}</div>`);
    pushChannels(category.channels || []);
    parts.push('</div>');
  }

  els.channelList.innerHTML = parts.join('') || '<p class="empty-state">Nenhum canal visível para o bot.</p>';
}

function renderMembers(groups) {
  if (!groups?.length) {
    els.memberList.innerHTML = '<p class="empty-state">Sem membros carregados.</p>';
    return;
  }

  els.memberList.innerHTML = groups
    .map(
      (group) => `
      <section class="member-group">
        <h3 class="member-group-title">${escapeHtml(group.name)} — ${group.count}</h3>
        ${group.members
          .map(
            (member) => `
          <div class="member-row">
            <img class="avatar" src="${escapeHtml(member.avatarUrl)}" alt="" loading="lazy" />
            <span class="member-name" style="color:${escapeHtml(member.color || '#f2f3f5')}">${escapeHtml(member.displayName)}</span>
          </div>`,
          )
          .join('')}
      </section>`,
    )
    .join('');
}

function updateComposer() {
  const enabled = Boolean(state.activeChannelId && state.canSend && !state.sending);
  els.messageInput.disabled = !state.activeChannelId || !state.canSend;
  els.sendBtn.dataset.locked = enabled ? '0' : '1';
  els.sendBtn.disabled = !enabled;
  els.exportBtn.disabled = !state.activeChannelId;
  els.messageInput.placeholder = !state.activeChannelId
    ? 'Selecione um canal para conversar'
    : state.canSend
      ? `Conversar em #${els.activeChannelName.textContent}`
      : 'Bot sem permissão para enviar neste canal';
}

function toInputDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function openExportModal() {
  if (!state.activeChannelId) return;
  const today = new Date();
  const monthAgo = new Date();
  monthAgo.setDate(today.getDate() - 30);

  els.exportChannelLabel.textContent = els.activeChannelName.textContent || 'canal';
  els.exportFrom.value = toInputDate(monthAgo);
  els.exportTo.value = toInputDate(today);
  els.exportModal.classList.remove('hidden');
}

function closeExportModal() {
  els.exportModal.classList.add('hidden');
  setButtonLoading(els.exportSubmit, false);
}

async function downloadExport(event) {
  event.preventDefault();
  if (!state.activeChannelId) return;

  const from = els.exportFrom.value;
  const to = els.exportTo.value;

  if (!from || !to) {
    showToast('Informe as duas datas.', true);
    return;
  }
  if (from > to) {
    showToast('A data inicial deve ser anterior ou igual à final.', true);
    return;
  }

  setButtonLoading(els.exportSubmit, true);
  setBusyHint('Preparando download…');

  try {
    const params = new URLSearchParams({ from, to });
    const response = await fetch(`/api/channels/${state.activeChannelId}/export?${params}`);
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.error || `Erro HTTP ${response.status}`);
    }

    const blob = await response.blob();
    const disposition = response.headers.get('Content-Disposition') || '';
    const match = disposition.match(/filename="([^"]+)"/);
    const filename = match?.[1] || `chat_${from}_${to}.txt`;

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);

    closeExportModal();
    setBusyHint('');
    showToast('Download iniciado.');
  } catch (error) {
    showToast(error.message, true);
    setBusyHint('');
  } finally {
    setButtonLoading(els.exportSubmit, false);
  }
}

function flattenGuildChannels(guild) {
  const groups = [];

  if (guild.uncategorized?.length) {
    groups.push({
      id: 'uncategorized',
      name: 'Canais de texto',
      channels: guild.uncategorized,
    });
  }

  for (const category of guild.categories || []) {
    groups.push({
      id: category.id,
      name: category.name,
      channels: category.channels || [],
    });
  }

  return groups;
}

function allFlatChannels(guild) {
  return flattenGuildChannels(guild).flatMap((group) => group.channels);
}

function syncGroupCheckbox(container, groupId) {
  const groupChecks = [...container.querySelectorAll(`.channel-check[data-group-id="${groupId}"]`)];
  const groupBox = container.querySelector(`.group-check[data-group-id="${groupId}"]`);
  if (!groupBox || groupChecks.length === 0) return;
  groupBox.checked = groupChecks.every((input) => input.checked);
  groupBox.indeterminate = !groupBox.checked && groupChecks.some((input) => input.checked);
}

function getSelectedSourceIdsFrom(container) {
  return [...container.querySelectorAll('.channel-check:checked')].map((input) => input.value);
}

function getSelectedSourceIds() {
  return getSelectedSourceIdsFrom(els.scheduleSources);
}

function fillSourcePicker(container, selectedIds = []) {
  if (!state.guild) return;
  const groups = flattenGuildChannels(state.guild);
  const selected = new Set(selectedIds);

  container.innerHTML = groups
    .map((group) => {
      const channelIds = group.channels.map((channel) => channel.id);
      const allChecked = channelIds.length > 0 && channelIds.every((id) => selected.has(id));
      return `
        <div class="source-group" data-group-id="${escapeHtml(group.id)}">
          <label class="source-group-title">
            <input type="checkbox" class="group-check" data-group-id="${escapeHtml(group.id)}" ${allChecked ? 'checked' : ''} />
            <span>${escapeHtml(group.name)}</span>
          </label>
          ${group.channels
            .map(
              (channel) => `
            <label class="source-item">
              <input type="checkbox" class="channel-check" value="${escapeHtml(channel.id)}" data-group-id="${escapeHtml(group.id)}" ${selected.has(channel.id) ? 'checked' : ''} />
              <span># ${escapeHtml(channel.name)}</span>
            </label>`,
            )
            .join('')}
        </div>`;
    })
    .join('') || '<p class="modal-note">Nenhum canal disponível.</p>';
}

function channelSelectOptions(selectedDestination) {
  return allFlatChannels(state.guild)
    .map(
      (channel) =>
        `<option value="${escapeHtml(channel.id)}" ${channel.id === selectedDestination ? 'selected' : ''}># ${escapeHtml(channel.name)}</option>`,
    )
    .join('');
}

function renderSchedulePickers(selectedIds = [], destinationId = null, aiDestinationId = null) {
  if (!state.guild) return;
  fillSourcePicker(els.scheduleSources, selectedIds);
  els.scheduleDestination.innerHTML = `<option value="">Selecione…</option>${channelSelectOptions(destinationId)}`;
  els.scheduleAiDestination.innerHTML = `<option value="">Selecione…</option>${channelSelectOptions(aiDestinationId || destinationId)}`;
}

function renderBoatosPickers(selectedIds = [], sheetIds = [], destinationId = null, mentionRoleId = null) {
  if (!state.guild) return;
  fillSourcePicker(els.boatosSources, selectedIds);
  if (els.boatosSheetSources) fillSourcePicker(els.boatosSheetSources, sheetIds);
  els.boatosDestination.innerHTML = `<option value="">Selecione…</option>${channelSelectOptions(destinationId)}`;

  const roles = state.guild.roles || [];
  els.boatosMentionRole.innerHTML =
    `<option value="">Nenhum</option>` +
    roles
      .map(
        (role) =>
          `<option value="${escapeHtml(role.id)}" ${role.id === mentionRoleId ? 'selected' : ''}>${escapeHtml(role.name)}</option>`,
      )
      .join('');
}

function getSelectedDaysFrom(container) {
  return [...container.querySelectorAll('input[type="checkbox"]:checked')].map((input) => Number(input.value));
}

function setSelectedDaysOn(container, days) {
  const selected = new Set((days || []).map(Number));
  for (const input of container.querySelectorAll('input[type="checkbox"]')) {
    input.checked = selected.has(Number(input.value));
  }
}

function dayLabels(days) {
  return (days || [])
    .map((day) => ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'][day] || day)
    .join(', ');
}

function getSelectedDateMode() {
  const checked = els.scheduleDateMode?.querySelector('input[name="schedule-date-mode"]:checked');
  return checked?.value === 'today' ? 'today' : 'range';
}

function setSelectedDateMode(mode) {
  const value = mode === 'today' ? 'today' : 'range';
  for (const input of els.scheduleDateMode.querySelectorAll('input[name="schedule-date-mode"]')) {
    input.checked = input.value === value;
  }
  syncScheduleDateModeUi();
}

function syncScheduleDateModeUi() {
  const todayMode = getSelectedDateMode() === 'today';
  els.scheduleDateRange.hidden = todayMode;
  els.scheduleDateTodayHint.hidden = !todayMode;
  els.scheduleDateFrom.required = !todayMode;
  els.scheduleDateTo.required = !todayMode;
  els.scheduleDateFrom.disabled = todayMode;
  els.scheduleDateTo.disabled = todayMode;
}

function formatScheduleStatus(config, timezone) {
  if (!config) return `Fuso: ${timezone}`;
  const period =
    config.dateMode === 'today'
      ? 'somente hoje'
      : config.dateFrom && config.dateTo
        ? `${config.dateFrom} → ${config.dateTo}`
        : 'período não definido';
  const txtTime = `${String(config.hour).padStart(2, '0')}:${String(config.minute).padStart(2, '0')}`;
  const aiTime = `${String(config.aiHour ?? 0).padStart(2, '0')}:${String(config.aiMinute ?? 0).padStart(2, '0')}`;
  const lastTxt = config.lastRunAt ? new Date(config.lastRunAt).toLocaleString('pt-BR') : 'nunca';
  const lastAi = config.aiLastRunAt ? new Date(config.aiLastRunAt).toLocaleString('pt-BR') : 'nunca';
  const errTxt = config.lastError ? ` · erro TXT: ${config.lastError}` : '';
  const errAi = config.aiLastError ? ` · erro IA: ${config.aiLastError}` : '';
  return (
    `Fuso ${timezone} · Msgs ${period} · ` +
    `TXT ${config.enabled ? 'ativo' : 'off'} ${txtTime} (${dayLabels(config.daysOfWeek) || '—'}) última ${lastTxt}` +
    ` · IA ${config.aiEnabled ? 'ativa' : 'off'} ${aiTime} (${dayLabels(config.aiDaysOfWeek) || '—'}) última ${lastAi}` +
    `${errTxt}${errAi}`
  );
}

function buildSchedulePayload() {
  const dateMode = getSelectedDateMode();
  return {
    enabled: els.scheduleEnabled.checked,
    sourceChannelIds: getSelectedSourceIds(),
    destinationChannelId: els.scheduleDestination.value || null,
    dateMode,
    dateFrom: dateMode === 'range' ? els.scheduleDateFrom.value || null : null,
    dateTo: dateMode === 'range' ? els.scheduleDateTo.value || null : null,
    hour: Number(els.scheduleHour.value),
    minute: Number(els.scheduleMinute.value),
    daysOfWeek: getSelectedDaysFrom(els.scheduleDays),
    aiEnabled: els.scheduleAiEnabled.checked,
    aiPrompt: els.scheduleAiPrompt.value || '',
    aiDestinationChannelId: els.scheduleAiDestination.value || null,
    aiHour: Number(els.scheduleAiHour.value),
    aiMinute: Number(els.scheduleAiMinute.value),
    aiDaysOfWeek: getSelectedDaysFrom(els.scheduleAiDays),
  };
}

async function openScheduleModal() {
  if (!state.guild) return;
  try {
    const data = await api('/api/export-schedule');
    const config = data.config || {};
    const today = new Date();
    const monthAgo = new Date();
    monthAgo.setDate(today.getDate() - 30);

    els.scheduleEnabled.checked = Boolean(config.enabled);
    els.scheduleHour.value = Number.isFinite(config.hour) ? config.hour : 0;
    els.scheduleMinute.value = Number.isFinite(config.minute) ? config.minute : 0;
    els.scheduleDateFrom.value = config.dateFrom || toInputDate(monthAgo);
    els.scheduleDateTo.value = config.dateTo || toInputDate(today);
    setSelectedDateMode(config.dateMode || 'range');
    setSelectedDaysOn(els.scheduleDays, config.daysOfWeek || [0, 1, 2, 3, 4, 5, 6]);

    els.scheduleAiEnabled.checked = Boolean(config.aiEnabled);
    els.scheduleAiPrompt.value = config.aiPrompt || '';
    els.scheduleAiHour.value = Number.isFinite(config.aiHour) ? config.aiHour : 0;
    els.scheduleAiMinute.value = Number.isFinite(config.aiMinute) ? config.aiMinute : 0;
    setSelectedDaysOn(els.scheduleAiDays, config.aiDaysOfWeek || [0, 1, 2, 3, 4, 5, 6]);

    renderSchedulePickers(
      config.sourceChannelIds || [],
      config.destinationChannelId,
      config.aiDestinationChannelId,
    );
    els.scheduleStatus.textContent = formatScheduleStatus(config, data.timezone || 'America/Sao_Paulo');
    els.scheduleModal.classList.remove('hidden');
  } catch (error) {
    showToast(error.message, true);
  }
}

function closeScheduleModal() {
  els.scheduleModal.classList.add('hidden');
  setButtonLoading(els.scheduleSubmit, false);
  setButtonLoading(els.scheduleRunNow, false);
  setButtonLoading(els.scheduleRunAiNow, false);
}

async function saveSchedule(event) {
  event.preventDefault();
  setButtonLoading(els.scheduleSubmit, true);
  try {
    const data = await api('/api/export-schedule', {
      method: 'PUT',
      body: JSON.stringify(buildSchedulePayload()),
    });
    els.scheduleStatus.textContent = formatScheduleStatus(data.config, data.timezone);
    showToast('Agendamento salvo.');
    closeScheduleModal();
  } catch (error) {
    showToast(error.message, true);
  } finally {
    setButtonLoading(els.scheduleSubmit, false);
  }
}

async function runScheduleNow() {
  setButtonLoading(els.scheduleRunNow, true);
  try {
    await api('/api/export-schedule', {
      method: 'PUT',
      body: JSON.stringify(buildSchedulePayload()),
    });
    const result = await api('/api/export-schedule/run', { method: 'POST' });
    showToast(`TXT enviado (${result.total} mensagens · ${result.channels} canais).`);
    const data = await api('/api/export-schedule');
    els.scheduleStatus.textContent = formatScheduleStatus(data.config, data.timezone);
  } catch (error) {
    showToast(error.message, true);
  } finally {
    setButtonLoading(els.scheduleRunNow, false);
  }
}

async function runAiScheduleNow() {
  setButtonLoading(els.scheduleRunAiNow, true);
  try {
    await api('/api/export-schedule', {
      method: 'PUT',
      body: JSON.stringify(buildSchedulePayload()),
    });
    const result = await api('/api/export-schedule/run-ai', { method: 'POST' });
    showToast(`Análise IA enviada (${result.total} mensagens · ${result.channels} canais).`);
    const data = await api('/api/export-schedule');
    els.scheduleStatus.textContent = formatScheduleStatus(data.config, data.timezone);
  } catch (error) {
    showToast(error.message, true);
  } finally {
    setButtonLoading(els.scheduleRunAiNow, false);
  }
}

function getSelectedBoatosDateMode() {
  const checked = els.boatosDateMode?.querySelector('input[name="boatos-date-mode"]:checked');
  return checked?.value === 'today' ? 'today' : 'range';
}

function setSelectedBoatosDateMode(mode) {
  const value = mode === 'today' ? 'today' : 'range';
  for (const input of els.boatosDateMode.querySelectorAll('input[name="boatos-date-mode"]')) {
    input.checked = input.value === value;
  }
  syncBoatosDateModeUi();
}

function syncBoatosDateModeUi() {
  const todayMode = getSelectedBoatosDateMode() === 'today';
  els.boatosDateRange.hidden = todayMode;
  els.boatosDateTodayHint.hidden = !todayMode;
  els.boatosDateFrom.required = !todayMode;
  els.boatosDateTo.required = !todayMode;
  els.boatosDateFrom.disabled = todayMode;
  els.boatosDateTo.disabled = todayMode;
}

function formatBoatosStatus(config, timezone) {
  if (!config) return `Fuso: ${timezone}`;
  const period =
    config.dateMode === 'today'
      ? 'somente hoje'
      : config.dateFrom && config.dateTo
        ? `${config.dateFrom} → ${config.dateTo}`
        : 'período não definido';
  const time = `${String(config.hour).padStart(2, '0')}:${String(config.minute).padStart(2, '0')}`;
  const last = config.lastRunAt ? new Date(config.lastRunAt).toLocaleString('pt-BR') : 'nunca';
  const err = config.lastError ? ` · erro: ${config.lastError}` : '';
  const mention = config.mentionRoleId ? ` · menciona cargo` : '';
  const sheets = config.characterSheetChannelIds?.length
    ? ` · ${config.characterSheetChannelIds.length} canal(is) de ficha`
    : '';
  return (
    `Fuso ${timezone} · ${config.enabled ? 'Ativo' : 'Desativado'} · Msgs ${period}${sheets} · ` +
    `Envio ${time} (${dayLabels(config.daysOfWeek) || '—'})${mention} · Última: ${last}${err}`
  );
}

function buildBoatosPayload() {
  const dateMode = getSelectedBoatosDateMode();
  return {
    enabled: els.boatosEnabled.checked,
    sourceChannelIds: getSelectedSourceIdsFrom(els.boatosSources),
    characterSheetChannelIds: els.boatosSheetSources ? getSelectedSourceIdsFrom(els.boatosSheetSources) : [],
    destinationChannelId: els.boatosDestination.value || null,
    mentionRoleId: els.boatosMentionRole.value || null,
    dateMode,
    dateFrom: dateMode === 'range' ? els.boatosDateFrom.value || null : null,
    dateTo: dateMode === 'range' ? els.boatosDateTo.value || null : null,
    prompt: els.boatosPrompt.value || '',
    hour: Number(els.boatosHour.value),
    minute: Number(els.boatosMinute.value),
    daysOfWeek: getSelectedDaysFrom(els.boatosDays),
  };
}

async function openBoatosModal() {
  if (!state.guild) return;
  try {
    const data = await api('/api/boatos-schedule');
    const config = data.config || {};
    const today = new Date();
    const monthAgo = new Date();
    monthAgo.setDate(today.getDate() - 30);

    els.boatosEnabled.checked = Boolean(config.enabled);
    els.boatosHour.value = Number.isFinite(config.hour) ? config.hour : 0;
    els.boatosMinute.value = Number.isFinite(config.minute) ? config.minute : 0;
    els.boatosDateFrom.value = config.dateFrom || toInputDate(monthAgo);
    els.boatosDateTo.value = config.dateTo || toInputDate(today);
    setSelectedBoatosDateMode(config.dateMode || 'range');
    setSelectedDaysOn(els.boatosDays, config.daysOfWeek || [0, 1, 2, 3, 4, 5, 6]);
    els.boatosPrompt.value = config.prompt || '';
    renderBoatosPickers(
      config.sourceChannelIds || [],
      config.characterSheetChannelIds || [],
      config.destinationChannelId,
      config.mentionRoleId,
    );
    els.boatosStatus.textContent = formatBoatosStatus(config, data.timezone || 'America/Sao_Paulo');
    els.boatosModal.classList.remove('hidden');
  } catch (error) {
    showToast(error.message, true);
  }
}

function closeBoatosModal() {
  els.boatosModal.classList.add('hidden');
  setButtonLoading(els.boatosSubmit, false);
  setButtonLoading(els.boatosRunNow, false);
}

async function saveBoatos(event) {
  event.preventDefault();
  setButtonLoading(els.boatosSubmit, true);
  try {
    const data = await api('/api/boatos-schedule', {
      method: 'PUT',
      body: JSON.stringify(buildBoatosPayload()),
    });
    els.boatosStatus.textContent = formatBoatosStatus(data.config, data.timezone);
    showToast('Agendamento de boatos salvo.');
    closeBoatosModal();
  } catch (error) {
    showToast(error.message, true);
  } finally {
    setButtonLoading(els.boatosSubmit, false);
  }
}

async function runBoatosNow() {
  setButtonLoading(els.boatosRunNow, true);
  try {
    await api('/api/boatos-schedule', {
      method: 'PUT',
      body: JSON.stringify(buildBoatosPayload()),
    });
    const result = await api('/api/boatos-schedule/run', { method: 'POST' });
    showToast(`Boatos enviados (${result.total} mensagens · ${result.messageCount} msg Discord).`);
    const data = await api('/api/boatos-schedule');
    els.boatosStatus.textContent = formatBoatosStatus(data.config, data.timezone);
  } catch (error) {
    showToast(error.message, true);
  } finally {
    setButtonLoading(els.boatosRunNow, false);
  }
}

const CLIMATE_SEASON_LABELS = {
  spring: 'Primavera',
  summer: 'Verão',
  autumn: 'Outono',
  winter: 'Inverno',
};

function formatClimateStatus(config, timezone) {
  if (!config) return `Fuso: ${timezone}`;
  const time = `${String(config.hour).padStart(2, '0')}:${String(config.minute).padStart(2, '0')}`;
  const last = config.lastRunAt ? new Date(config.lastRunAt).toLocaleString('pt-BR') : 'nunca';
  const err = config.lastError ? ` · erro: ${config.lastError}` : '';
  const season = CLIMATE_SEASON_LABELS[config.season] || config.season || '—';
  return (
    `Fuso ${timezone} · ${config.enabled ? 'Ativo' : 'Desativado'} · ` +
    `Temporada ${season} · Envio ${time} (${dayLabels(config.daysOfWeek) || '—'}) · Última: ${last}${err}`
  );
}

function renderClimatePicker(destinationId = null) {
  if (!state.guild) return;
  els.climateDestination.innerHTML = `<option value="">Selecione…</option>${channelSelectOptions(destinationId)}`;
}

function buildClimatePayload() {
  return {
    enabled: els.climateEnabled.checked,
    destinationChannelId: els.climateDestination.value || null,
    season: els.climateSeason.value || 'autumn',
    promptExtra: els.climatePromptExtra.value || '',
    hour: Number(els.climateHour.value),
    minute: Number(els.climateMinute.value),
    daysOfWeek: getSelectedDaysFrom(els.climateDays),
  };
}

async function openClimateModal() {
  if (!state.guild) return;
  try {
    const data = await api('/api/climate-schedule');
    const config = data.config || {};

    els.climateEnabled.checked = Boolean(config.enabled);
    els.climateHour.value = Number.isFinite(config.hour) ? config.hour : 8;
    els.climateMinute.value = Number.isFinite(config.minute) ? config.minute : 0;
    els.climateSeason.value = config.season || 'autumn';
    els.climatePromptExtra.value = config.promptExtra || '';
    setSelectedDaysOn(els.climateDays, config.daysOfWeek || [0, 1, 2, 3, 4, 5, 6]);
    renderClimatePicker(config.destinationChannelId);
    els.climateStatus.textContent = formatClimateStatus(config, data.timezone || 'America/Sao_Paulo');
    els.climateModal.classList.remove('hidden');
  } catch (error) {
    showToast(error.message, true);
  }
}

function closeClimateModal() {
  els.climateModal.classList.add('hidden');
  setButtonLoading(els.climateSubmit, false);
  setButtonLoading(els.climateRunNow, false);
}

async function saveClimate(event) {
  event.preventDefault();
  setButtonLoading(els.climateSubmit, true);
  try {
    const data = await api('/api/climate-schedule', {
      method: 'PUT',
      body: JSON.stringify(buildClimatePayload()),
    });
    els.climateStatus.textContent = formatClimateStatus(data.config, data.timezone);
    showToast('Configuração de clima salva.');
  } catch (error) {
    showToast(error.message, true);
  } finally {
    setButtonLoading(els.climateSubmit, false);
  }
}

async function runClimateNow() {
  setButtonLoading(els.climateRunNow, true);
  try {
    await api('/api/climate-schedule', {
      method: 'PUT',
      body: JSON.stringify(buildClimatePayload()),
    });
    const result = await api('/api/climate-schedule/run', { method: 'POST' });
    showToast(`Clima enviado para #${result.destinationName} (${result.messageCount} msg).`);
    const data = await api('/api/climate-schedule');
    els.climateStatus.textContent = formatClimateStatus(data.config, data.timezone);
  } catch (error) {
    showToast(error.message, true);
  } finally {
    setButtonLoading(els.climateRunNow, false);
  }
}

function openToolsModal() {
  els.toolsModal.classList.remove('hidden');
}

function closeToolsModal() {
  els.toolsModal.classList.add('hidden');
}

async function openToolFromHub(tool) {
  closeToolsModal();
  if (tool === 'schedule') await openScheduleModal();
  else if (tool === 'boatos') await openBoatosModal();
  else if (tool === 'message') await openMessageModal();
  else if (tool === 'climate') await openClimateModal();
}

function formatMessageScheduleStatus(items, timezone) {
  const list = Array.isArray(items) ? items : [];
  const active = list.filter((item) => item.enabled).length;
  return `Fuso ${timezone} · ${list.length} agendamento(s) · ${active} ativo(s)`;
}

function channelNameById(channelId) {
  if (!state.guild || !channelId) return channelId || '—';
  const channel = allFlatChannels(state.guild).find((entry) => entry.id === channelId);
  return channel ? `#${channel.name}` : channelId;
}

function roleNameById(roleId) {
  if (!roleId) return null;
  const role = (state.guild?.roles || []).find((entry) => entry.id === roleId);
  return role ? role.name : roleId;
}

function buildMessageSchedulePayload() {
  return {
    enabled: els.messageEnabled.checked,
    channelId: els.messageChannel.value || null,
    mentionRoleId: els.messageMentionRole.value || null,
    date: els.messageDate.value || null,
    hour: Number(els.messageHour.value),
    minute: Number(els.messageMinute.value),
    content: els.messageContent.value || '',
  };
}

function renderMessageChannelPicker(selectedId = null) {
  if (!state.guild) return;
  els.messageChannel.innerHTML = `<option value="">Selecione…</option>${channelSelectOptions(selectedId)}`;

  const roles = state.guild.roles || [];
  const selectedRole = els.messageMentionRole.value || '';
  els.messageMentionRole.innerHTML =
    `<option value="">Nenhum</option>` +
    roles
      .map(
        (role) =>
          `<option value="${escapeHtml(role.id)}" ${role.id === selectedRole ? 'selected' : ''}>${escapeHtml(role.name)}</option>`,
      )
      .join('');
}

function renderMessageScheduleList(items = []) {
  if (!items.length) {
    els.messageList.innerHTML = '<p class="modal-note">Nenhuma mensagem agendada ainda.</p>';
    return;
  }

  els.messageList.innerHTML = items
    .map((item) => {
      const time = `${item.date || '—'} ${String(item.hour).padStart(2, '0')}:${String(item.minute).padStart(2, '0')}`;
      const mention = roleNameById(item.mentionRoleId);
      const preview = escapeHtml((item.content || '').slice(0, 160));
      const status = item.enabled ? 'ativo' : 'enviado/off';
      const err = item.lastError ? ` · erro: ${escapeHtml(item.lastError)}` : '';
      return `
        <article class="message-schedule-item" data-id="${escapeHtml(item.id)}">
          <div class="message-schedule-item-meta">
            <span>${escapeHtml(time)}</span>
            <span>${escapeHtml(channelNameById(item.channelId))}</span>
            <span>${status}</span>
            ${mention ? `<span>@${escapeHtml(mention)}</span>` : ''}
            ${err}
          </div>
          <div class="message-schedule-item-body">${preview || '<em>(vazia)</em>'}</div>
          <div class="message-schedule-item-actions">
            <button type="button" data-message-run="${escapeHtml(item.id)}">Enviar agora</button>
            <button type="button" class="is-danger" data-message-delete="${escapeHtml(item.id)}">Remover</button>
          </div>
        </article>`;
    })
    .join('');
}

async function refreshMessageSchedules() {
  const data = await api('/api/message-schedule');
  renderMessageScheduleList(data.items || []);
  els.messageStatus.textContent = formatMessageScheduleStatus(data.items || [], data.timezone || 'America/Sao_Paulo');
  return data;
}

async function openMessageModal() {
  if (!state.guild) return;
  try {
    const today = new Date();
    els.messageEnabled.checked = true;
    els.messageDate.value = toInputDate(today);
    els.messageHour.value = 12;
    els.messageMinute.value = 0;
    els.messageContent.value = '';
    els.messageMentionRole.value = '';
    renderMessageChannelPicker(state.activeChannelId);
    await refreshMessageSchedules();
    els.messageModal.classList.remove('hidden');
  } catch (error) {
    showToast(error.message, true);
  }
}

function closeMessageModal() {
  els.messageModal.classList.add('hidden');
  setButtonLoading(els.messageSubmit, false);
}

async function saveMessageSchedule(event) {
  event.preventDefault();
  setButtonLoading(els.messageSubmit, true);
  try {
    const data = await api('/api/message-schedule', {
      method: 'POST',
      body: JSON.stringify(buildMessageSchedulePayload()),
    });
    renderMessageScheduleList(data.items || []);
    els.messageStatus.textContent = formatMessageScheduleStatus(data.items || [], data.timezone);
    els.messageContent.value = '';
    showToast('Mensagem agendada adicionada.');
  } catch (error) {
    showToast(error.message, true);
  } finally {
    setButtonLoading(els.messageSubmit, false);
  }
}

async function runMessageScheduleNow(id) {
  try {
    const result = await api(`/api/message-schedule/${id}/run`, { method: 'POST' });
    renderMessageScheduleList(result.items || []);
    els.messageStatus.textContent = formatMessageScheduleStatus(
      result.items || [],
      'America/Sao_Paulo',
    );
    showToast(`Mensagem enviada em #${result.channelName}.`);
  } catch (error) {
    showToast(error.message, true);
  }
}

async function deleteMessageScheduleItem(id) {
  try {
    const data = await api(`/api/message-schedule/${id}`, { method: 'DELETE' });
    renderMessageScheduleList(data.items || []);
    els.messageStatus.textContent = formatMessageScheduleStatus(data.items || [], data.timezone);
    showToast('Agendamento removido.');
  } catch (error) {
    showToast(error.message, true);
  }
}

async function selectChannel(channelId, channelName, canSend) {
  if (state.activeChannelId === channelId && state.messages.length) return;

  if (abortController) abortController.abort();
  abortController = new AbortController();

  state.activeChannelId = channelId;
  state.canSend = canSend;
  state.messages = [];
  state.hasMore = false;
  state.oldestId = null;
  state.loadToken += 1;

  els.activeChannelName.textContent = channelName;
  els.channelHeading.classList.add('is-switching');
  setActiveChannelButton(channelId);
  updateComposer();
  els.messageList.innerHTML = '';
  updateEmptyState();
  setLoadingOverlay(true);

  await loadMessages({ initial: true, signal: abortController.signal });
  els.channelHeading.classList.remove('is-switching');
}

async function loadMessages({ initial = false, older = false, signal } = {}) {
  if (!state.activeChannelId || (state.loadingMessages && !initial)) return;

  const token = state.loadToken;
  state.loadingMessages = true;

  if (older) {
    setButtonLoading(els.loadOlderBtn, true);
    setBusyHint('Carregando histórico…');
  } else if (initial) {
    setBusyHint('Carregando mensagens…');
    setLoadingOverlay(true);
  }

  try {
    const params = new URLSearchParams({ limit: '50' });
    if (older && state.oldestId) params.set('before', state.oldestId);

    const data = await api(`/api/channels/${state.activeChannelId}/messages?${params}`, { signal });
    if (token !== state.loadToken) return;

    state.canSend = Boolean(data.canSend);
    updateComposer();

    if (older) {
      state.messages = [...data.messages, ...state.messages];
    } else {
      state.messages = data.messages;
    }

    state.hasMore = Boolean(data.hasMore);
    state.oldestId = state.messages[0]?.id ?? null;
    renderMessages({
      stickToBottom: initial && !older,
      preserveScroll: older,
      animate: initial && !older,
    });
    setBusyHint('');
  } catch (error) {
    if (error.name === 'AbortError') return;
    setBusyHint(error.message);
    showToast(error.message, true);
  } finally {
    if (token === state.loadToken) {
      state.loadingMessages = false;
      setLoadingOverlay(false);
      setButtonLoading(els.loadOlderBtn, false);
    }
  }
}

async function sendMessage(event) {
  event.preventDefault();
  const content = els.messageInput.value.trim();
  if (!content || !state.activeChannelId || !state.canSend || state.sending) return;

  state.sending = true;
  setButtonLoading(els.sendBtn, true);
  updateComposer();

  try {
    const data = await api(`/api/channels/${state.activeChannelId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ content }),
    });
    state.messages.push(data.message);
    els.messageInput.value = '';
    appendMessage(data.message);
  } catch (error) {
    showToast(error.message, true);
  } finally {
    state.sending = false;
    setButtonLoading(els.sendBtn, false);
    updateComposer();
    els.messageInput.focus();
  }
}

function getGuildAcronym(name) {
  if (!name) return '?';
  const clean = String(name).trim();
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length === 1) {
    return clean.slice(0, 3).toUpperCase();
  }
  return words
    .map((w) => Array.from(w)[0])
    .join('')
    .slice(0, 4)
    .toUpperCase();
}

function renderGuildsNav(guilds) {
  if (!els.guildRailList) return;
  els.guildRailList.innerHTML = guilds
    .map((g) => {
      const isActive = g.id === state.currentGuildId;
      const content = g.iconUrl
        ? `<img src="${escapeHtml(g.iconUrl)}" alt="${escapeHtml(g.name)}" loading="lazy" />`
        : `<span class="guild-nav-acronym">${escapeHtml(getGuildAcronym(g.name))}</span>`;
      const meta = g.memberCount ? `${g.memberCount} membros` : 'Servidor Discord';
      return `
        <div class="guild-nav-item ${isActive ? 'is-active' : ''}" data-guild-id="${escapeHtml(g.id)}" data-tooltip-name="${escapeHtml(g.name)}" data-tooltip-meta="${escapeHtml(meta)}">
          <div class="guild-nav-pill"></div>
          <button type="button" class="guild-nav-btn" data-guild-id="${escapeHtml(g.id)}" aria-label="${escapeHtml(g.name)}" title="${escapeHtml(g.name)}">
            ${content}
          </button>
        </div>
      `;
    })
    .join('');
}

function renderGuildsDropdown(guilds) {
  if (!els.serverDropdownList) return;
  if (els.serverDropdownTitle) {
    els.serverDropdownTitle.textContent = `Servidores (${guilds.length})`;
  }
  if (!guilds.length) {
    els.serverDropdownList.innerHTML = '<div class="empty-state" style="padding:12px;font-size:12px;">Nenhum servidor encontrado.</div>';
    return;
  }
  els.serverDropdownList.innerHTML = guilds
    .map((g) => {
      const isActive = g.id === state.currentGuildId;
      const iconHtml = g.iconUrl
        ? `<img class="dropdown-item-icon" src="${escapeHtml(g.iconUrl)}" alt="" loading="lazy" />`
        : `<div class="dropdown-item-icon">${escapeHtml(getGuildAcronym(g.name))}</div>`;
      const membersText = g.memberCount ? `${g.memberCount} membros` : 'Servidor Discord';
      return `
        <button type="button" class="server-dropdown-item ${isActive ? 'is-active' : ''}" data-guild-id="${escapeHtml(g.id)}" role="menuitem">
          ${iconHtml}
          <div class="dropdown-item-info">
            <span class="dropdown-item-name">${escapeHtml(g.name)}</span>
            <span class="dropdown-item-count">${escapeHtml(membersText)}</span>
          </div>
          ${isActive ? `
            <span class="item-check" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="20 6 9 17 4 12"></polyline>
              </svg>
            </span>
          ` : ''}
        </button>
      `;
    })
    .join('');
}

function updateActiveGuildUi(guildId) {
  document.querySelectorAll('#guild-rail-list .guild-nav-item').forEach((item) => {
    item.classList.toggle('is-active', item.dataset.guildId === guildId);
  });

  document.querySelectorAll('#server-dropdown-list .server-dropdown-item').forEach((item) => {
    const isActive = item.dataset.guildId === guildId;
    item.classList.toggle('is-active', isActive);
    let check = item.querySelector('.item-check');
    if (isActive && !check) {
      const span = document.createElement('span');
      span.className = 'item-check';
      span.setAttribute('aria-hidden', 'true');
      span.innerHTML = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
      item.appendChild(span);
    } else if (!isActive && check) {
      check.remove();
    }
  });

  if (els.guildSelect && !els.guildSelect.classList.contains('hidden')) {
    els.guildSelect.value = guildId;
  }
}

function toggleServerDropdown() {
  if (!els.serverDropdownMenu) return;
  const isHidden = els.serverDropdownMenu.classList.contains('hidden');
  if (isHidden) {
    openServerDropdown();
  } else {
    closeServerDropdown();
  }
}

function openServerDropdown() {
  if (!els.serverDropdownMenu) return;
  els.serverDropdownMenu.classList.remove('hidden');
  els.serverHeaderBtn?.setAttribute('aria-expanded', 'true');
}

function closeServerDropdown() {
  if (!els.serverDropdownMenu) return;
  els.serverDropdownMenu.classList.add('hidden');
  els.serverHeaderBtn?.setAttribute('aria-expanded', 'false');
}

async function refreshGuildsList() {
  try {
    const resp = await api('/api/guilds');
    state.guilds = Array.isArray(resp.guilds) ? resp.guilds : [];
  } catch (err) {
    console.error('Falha ao listar servidores:', err);
    state.guilds = [];
  }
  renderGuildsNav(state.guilds);
  renderGuildsDropdown(state.guilds);
  if (state.currentGuildId) {
    updateActiveGuildUi(state.currentGuildId);
  }
}

function initGuildRailTooltips() {
  if (!els.guildRailTooltip || !els.guildsNav) return;

  els.guildsNav.addEventListener('mouseover', (e) => {
    const item = e.target.closest('.guild-nav-item');
    if (!item) return;

    const name = item.dataset.tooltipName;
    const meta = item.dataset.tooltipMeta;
    if (!name) return;

    els.tooltipName.textContent = name;
    if (meta) {
      els.tooltipMeta.textContent = meta;
      els.tooltipMeta.classList.remove('hidden');
    } else {
      els.tooltipMeta.textContent = '';
      els.tooltipMeta.classList.add('hidden');
    }

    const rect = item.getBoundingClientRect();
    els.guildRailTooltip.style.top = `${rect.top + rect.height / 2}px`;
    els.guildRailTooltip.style.left = `${rect.right + 12}px`;
    els.guildRailTooltip.classList.remove('hidden');
  });

  els.guildsNav.addEventListener('mouseout', (e) => {
    const item = e.target.closest('.guild-nav-item');
    const related = e.relatedTarget?.closest?.('.guild-nav-item');
    if (item && (!related || related !== item)) {
      els.guildRailTooltip.classList.add('hidden');
    }
  });
}

async function loadGuildData(guildId = null) {
  setBusyHint('Carregando servidor…');
  const path = guildId ? `/api/guild?guildId=${encodeURIComponent(guildId)}` : '/api/guild';
  const guild = await api(path);
  state.guild = guild;
  state.currentGuildId = guild.id;
  els.guildName.textContent = guild.name;
  if (els.guildMemberCount) {
    els.guildMemberCount.textContent = guild.memberCount ? `${guild.memberCount} membros` : '';
  }
  if (els.guildSelect && !els.guildSelect.classList.contains('hidden')) {
    els.guildSelect.value = guild.id;
  }
  if (els.guildIcon) {
    if (guild.iconUrl) {
      els.guildIcon.src = guild.iconUrl;
      els.guildIcon.hidden = false;
    } else {
      els.guildIcon.hidden = true;
    }
  }
  if (guild.bot) {
    els.botAvatar.src = guild.bot.avatarUrl;
    els.botName.textContent = guild.bot.displayName || guild.bot.username;
  }
  renderChannels(guild);
  updateActiveGuildUi(guild.id);
  els.app.classList.remove('is-booting');
  setBusyHint(guild.botIsAdmin ? '' : 'Bot sem Administrador — alguns canais podem faltar.');

  const first =
    guild.uncategorized?.[0] ||
    guild.categories?.flatMap((c) => c.channels || [])?.[0] ||
    null;
  if (first) {
    await selectChannel(first.id, first.name, first.canSend);
  } else {
    state.activeChannelId = null;
    els.activeChannelName.textContent = 'nenhum canal';
    els.messageList.innerHTML = '';
    els.messagesEmpty.classList.remove('hidden');
    els.messagesEmpty.textContent = 'Nenhum canal de texto disponível neste servidor.';
    updateComposer();
  }

  try {
    const members = await api(`/api/members?guildId=${encodeURIComponent(guild.id)}`);
    state.membersLoaded = true;
    renderMembers(members.groups || []);
  } catch {
    state.membersLoaded = false;
  }
}

function syncAdminLandingControls() {
  const isAdmin = Boolean(currentAuthSession?.authorized);
  const gestaoBtn = document.getElementById('landing-tab-gestao-btn');
  gestaoBtn?.classList.toggle('hidden', !isAdmin);
  if (!isAdmin) {
    const gestaoTab = document.getElementById('tab-gestao');
    if (gestaoTab && !gestaoTab.classList.contains('hidden')) {
      activateLandingTab('mapa');
    }
  }
}

function showAuthGate({ message = '', isError = false, showLogin = false, showLogout = false, user = null }) {
  els.app.classList.add('hidden');
  els.authGate?.classList.remove('hidden');
  syncAdminLandingControls();
  if (typeof window.initWesterosMap === 'function') {
    window.initWesterosMap();
  }
  if (els.authGateBanner && els.authGateMessage) {
    const showBanner = Boolean(message && isError);
    els.authGateBanner.classList.toggle('hidden', !showBanner);
    els.authGateMessage.textContent = message;
    els.authGateMessage.classList.toggle('is-error', isError);
  }
  if (els.authLoginBtn) els.authLoginBtn.classList.toggle('hidden', !showLogin);
  if (els.authLogoutBtn) els.authLogoutBtn.classList.toggle('hidden', !showLogout);
  if (els.authUserPill) {
    els.authUserPill.classList.toggle('hidden', !user);
    if (user) {
      els.authUserAvatar.src = user.avatarUrl || '';
      els.authUserName.textContent = user.displayName || user.username || '';
    }
  }
}

async function handleLogout() {
  try {
    await fetch('/auth/logout', { method: 'POST' });
  } finally {
    window.location.href = '/';
  }
}

let currentAuthSession = null;

els.authLogoutBtn?.addEventListener('click', handleLogout);
els.logoutBtn?.addEventListener('click', handleLogout);

els.backToHomeBtn?.addEventListener('click', () => {
  showAuthGate({
    showLogin: true,
    showLogout: true,
    user: currentAuthSession?.user || null,
  });
});

document.getElementById('open-gestao-btn')?.addEventListener('click', () => {
  if (!currentAuthSession?.authorized) return;
  showAuthGate({
    showLogin: true,
    showLogout: true,
    user: currentAuthSession?.user || null,
  });
  activateLandingTab('gestao');
});

els.authLoginBtn?.addEventListener('click', (event) => {
  if (currentAuthSession?.authorized) {
    event.preventDefault();
    els.authGate?.classList.add('hidden');
    els.app.classList.remove('hidden');
  }
});

async function checkDashboardAuth() {
  const params = new URLSearchParams(window.location.search);
  const authError = params.get('authError');
  if (authError) {
    window.history.replaceState({}, '', window.location.pathname);
  }

  const res = await fetch('/api/auth/me', { cache: 'no-store' });
  const auth = await res.json();

  if (!auth.configured) {
    showAuthGate({
      title: 'Autenticação não configurada',
      message: 'Configure DISCORD_CLIENT_SECRET no servidor para habilitar o login de administradores.',
      isError: true,
    });
    return false;
  }

  if (!auth.authenticated) {
    const errorMsg =
      authError === 'invalid_state'
        ? 'Sessão de login expirada. Tente entrar novamente.'
        : authError === 'oauth_failed'
          ? 'Falha ao autenticar com o Discord. Tente novamente.'
          : 'Apenas administradores dos servidores vinculados podem acessar o dashboard.';
    showAuthGate({
      title: 'Corvo — Acesso Restrito',
      message: errorMsg,
      isError: Boolean(authError),
      showLogin: true,
    });
    return false;
  }

  if (!auth.botReady) {
    showAuthGate({
      title: 'Conectando ao Discord…',
      message: 'O bot ainda está inicializando. Tentando novamente em instantes…',
      user: auth.user,
      showLogout: true,
    });
    setTimeout(() => bootstrap(), 3000);
    return false;
  }

  if (!auth.authorized) {
    showAuthGate({
      title: 'Acesso negado',
      message: 'Sua conta não possui cargo de Administrador em nenhum servidor vinculado a este bot.',
      isError: true,
      user: auth.user,
      showLogout: true,
    });
    return false;
  }

  currentAuthSession = auth;
  syncAdminLandingControls();
  els.authGate?.classList.add('hidden');
  els.app.classList.remove('hidden');
  return true;
}

async function bootstrap() {
  try {
    const allowed = await checkDashboardAuth();
    if (!allowed) return;

    setBusyHint('Conectando ao Discord…');
    initGuildRailTooltips();
    await refreshGuildsList();

    if (state.guilds.length > 1 && els.guildSelect) {
      els.guildSelect.innerHTML = state.guilds
        .map((g) => `<option value="${escapeHtml(g.id)}">${escapeHtml(g.name)}</option>`)
        .join('');
      els.guildSelect.addEventListener('change', async (e) => {
        try {
          await loadGuildData(e.target.value);
        } catch (err) {
          showToast(err.message, true);
        }
      });
    }

    const initialGuildId = state.guilds[0]?.id || null;
    await loadGuildData(initialGuildId);
  } catch (error) {
    els.app.classList.remove('is-booting');
    els.guildName.textContent = 'Indisponível';
    setBusyHint(error.message);
    showToast(error.message, true);
  }
}

els.guildRailList?.addEventListener('click', async (event) => {
  const item = event.target.closest('[data-guild-id]');
  if (!item) return;
  const guildId = item.dataset.guildId;
  if (!guildId || guildId === state.currentGuildId) return;
  try {
    await loadGuildData(guildId);
  } catch (err) {
    showToast(`Erro ao alternar servidor: ${err.message}`, true);
  }
});

els.serverDropdownList?.addEventListener('click', async (event) => {
  const item = event.target.closest('[data-guild-id]');
  if (!item) return;
  const guildId = item.dataset.guildId;
  closeServerDropdown();
  if (!guildId || guildId === state.currentGuildId) return;
  try {
    await loadGuildData(guildId);
  } catch (err) {
    showToast(`Erro ao alternar servidor: ${err.message}`, true);
  }
});

els.serverHeaderBtn?.addEventListener('click', (e) => {
  e.stopPropagation();
  toggleServerDropdown();
});

els.refreshGuildsBtn?.addEventListener('click', async (e) => {
  e.stopPropagation();
  setButtonLoading(els.refreshGuildsBtn, true);
  try {
    await refreshGuildsList();
    showToast('Lista de servidores atualizada!');
  } catch (err) {
    showToast(`Erro ao atualizar servidores: ${err.message}`, true);
  } finally {
    setButtonLoading(els.refreshGuildsBtn, false);
  }
});

els.guildHomeBtn?.addEventListener('click', () => {
  showToast(`Conectado ao Discord (${state.guilds.length} servidor${state.guilds.length === 1 ? '' : 'es'}).`);
});

document.addEventListener('click', (event) => {
  if (els.serverDropdownMenu && !els.serverDropdownMenu.classList.contains('hidden')) {
    if (!els.serverDropdownMenu.contains(event.target) && !els.serverHeaderBtn?.contains(event.target)) {
      closeServerDropdown();
    }
  }
});

els.channelList.addEventListener('click', (event) => {
  const button = event.target.closest('.channel-btn');
  if (!button) return;
  selectChannel(button.dataset.channelId, button.dataset.channelName, button.dataset.canSend === '1');
});

els.loadOlderBtn.addEventListener('click', () => loadMessages({ older: true }));
els.composer.addEventListener('submit', sendMessage);
els.exportBtn.addEventListener('click', openExportModal);
els.exportForm.addEventListener('submit', downloadExport);
els.exportModal.addEventListener('click', (event) => {
  if (event.target.closest('[data-close-modal]')) closeExportModal();
});

els.toolsBtn.addEventListener('click', openToolsModal);
els.toolsModal.addEventListener('click', (event) => {
  if (event.target.closest('[data-close-tools]')) {
    closeToolsModal();
    return;
  }
  const tool = event.target.closest('[data-open-tool]')?.getAttribute('data-open-tool');
  if (tool) void openToolFromHub(tool);
});

els.scheduleForm.addEventListener('submit', saveSchedule);
els.scheduleRunNow.addEventListener('click', runScheduleNow);
els.scheduleRunAiNow.addEventListener('click', runAiScheduleNow);
els.scheduleDateMode.addEventListener('change', syncScheduleDateModeUi);
els.scheduleModal.addEventListener('click', (event) => {
  if (event.target.closest('[data-close-schedule]')) closeScheduleModal();
});
els.scheduleSources.addEventListener('change', (event) => {
  const groupCheck = event.target.closest('.group-check');
  if (groupCheck) {
    const groupId = groupCheck.dataset.groupId;
    for (const input of els.scheduleSources.querySelectorAll(`.channel-check[data-group-id="${groupId}"]`)) {
      input.checked = groupCheck.checked;
    }
    groupCheck.indeterminate = false;
    return;
  }

  const channelCheck = event.target.closest('.channel-check');
  if (channelCheck) syncGroupCheckbox(els.scheduleSources, channelCheck.dataset.groupId);
});

els.boatosForm.addEventListener('submit', saveBoatos);
els.boatosRunNow.addEventListener('click', runBoatosNow);
els.boatosDateMode.addEventListener('change', syncBoatosDateModeUi);
els.boatosModal.addEventListener('click', (event) => {
  if (event.target.closest('[data-close-boatos]')) closeBoatosModal();
});
els.boatosSources.addEventListener('change', (event) => {
  const groupCheck = event.target.closest('.group-check');
  if (groupCheck) {
    const groupId = groupCheck.dataset.groupId;
    for (const input of els.boatosSources.querySelectorAll(`.channel-check[data-group-id="${groupId}"]`)) {
      input.checked = groupCheck.checked;
    }
    groupCheck.indeterminate = false;
    return;
  }

  const channelCheck = event.target.closest('.channel-check');
  if (channelCheck) syncGroupCheckbox(els.boatosSources, channelCheck.dataset.groupId);
});

els.boatosSheetSources?.addEventListener('change', (event) => {
  const groupCheck = event.target.closest('.group-check');
  if (groupCheck) {
    const groupId = groupCheck.dataset.groupId;
    for (const input of els.boatosSheetSources.querySelectorAll(`.channel-check[data-group-id="${groupId}"]`)) {
      input.checked = groupCheck.checked;
    }
    groupCheck.indeterminate = false;
    return;
  }

  const channelCheck = event.target.closest('.channel-check');
  if (channelCheck) syncGroupCheckbox(els.boatosSheetSources, channelCheck.dataset.groupId);
});

els.messageForm.addEventListener('submit', saveMessageSchedule);
els.messageModal.addEventListener('click', (event) => {
  if (event.target.closest('[data-close-message]')) closeMessageModal();
});
els.messageList.addEventListener('click', (event) => {
  const runId = event.target.closest('[data-message-run]')?.getAttribute('data-message-run');
  if (runId) {
    runMessageScheduleNow(runId);
    return;
  }
  const deleteId = event.target.closest('[data-message-delete]')?.getAttribute('data-message-delete');
  if (deleteId) deleteMessageScheduleItem(deleteId);
});

els.climateForm.addEventListener('submit', saveClimate);
els.climateRunNow.addEventListener('click', runClimateNow);
els.climateModal.addEventListener('click', (event) => {
  if (event.target.closest('[data-close-climate]')) closeClimateModal();
});

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  if (!els.exportModal.classList.contains('hidden')) closeExportModal();
  if (!els.toolsModal.classList.contains('hidden')) closeToolsModal();
  if (!els.scheduleModal.classList.contains('hidden')) closeScheduleModal();
  if (!els.boatosModal.classList.contains('hidden')) closeBoatosModal();
  if (!els.messageModal.classList.contains('hidden')) closeMessageModal();
  if (!els.climateModal.classList.contains('hidden')) closeClimateModal();
  closeServerDropdown();
});

els.messages.addEventListener('scroll', () => {
  clearTimeout(scrollLoadTimer);
  scrollLoadTimer = setTimeout(() => {
    if (els.messages.scrollTop < 80 && state.hasMore && !state.loadingMessages) {
      loadMessages({ older: true });
    }
  }, 80);
});

let rpHousesCache = [];

function syncRpCrestPreview(value) {
  const url = (value || '').trim();
  const hasImg = Boolean(url);
  if (els.rpHouseCrestPreview) {
    els.rpHouseCrestPreview.src = hasImg ? url : '';
    els.rpHouseCrestPreview.classList.toggle('hidden', !hasImg);
  }
  els.rpHouseCrestEmpty?.classList.toggle('hidden', hasImg);
  els.rpHouseCrestClear?.classList.toggle('hidden', !hasImg);
}

function resizeCrestFileToDataUrl(file, maxSize = 256) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Arquivo de imagem inválido.'));
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/png'));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function populateRpLocationOptions(filterQuery = '', selectedLocationId = '') {
  if (!els.rpHouseLocation) return;
  const data = window.WESTEROS_DATA;
  const q = String(filterQuery || '').trim().toLowerCase();
  const parts = ['<option value="">Sem território</option>'];

  if (data) {
    for (const great of data.greatHouses || []) {
      const groupOptions = [];
      const capLabel = `${great.seat} (substitui ${great.houseName})`;
      if (
        !q ||
        capLabel.toLowerCase().includes(q) ||
        great.regionName.toLowerCase().includes(q)
      ) {
        groupOptions.push(
          `<option value="${escapeHtml(great.id)}" data-region-id="${escapeHtml(great.id)}" data-seat="${escapeHtml(great.seat)}">${escapeHtml(capLabel)}</option>`,
        );
      }

      const vassals = (data.vassalHouses || [])
        .filter((v) => v.regionId === great.id)
        .sort((a, b) => a.seat.localeCompare(b.seat));
      for (const v of vassals) {
        const vLabel = `${v.seat} (substitui ${v.name})`;
        if (
          !q ||
          vLabel.toLowerCase().includes(q) ||
          great.regionName.toLowerCase().includes(q)
        ) {
          groupOptions.push(
            `<option value="${escapeHtml(v.id)}" data-region-id="${escapeHtml(v.regionId)}" data-seat="${escapeHtml(v.seat)}">${escapeHtml(vLabel)}</option>`,
          );
        }
      }

      if (groupOptions.length > 0) {
        parts.push(`<optgroup label="${escapeHtml(great.regionName)}">${groupOptions.join('')}</optgroup>`);
      }
    }

    const essosOptions = [];
    for (const er of data.essosRegions || []) {
      const eLabel = `${er.name} (Essos)`;
      if (!q || eLabel.toLowerCase().includes(q)) {
        essosOptions.push(
          `<option value="${escapeHtml(er.id)}" data-region-id="${escapeHtml(er.id)}" data-seat="${escapeHtml(er.name)}">${escapeHtml(eLabel)}</option>`,
        );
      }
      const essosVassals = (data.vassalHouses || [])
        .filter((v) => v.regionId === er.id)
        .sort((a, b) => a.seat.localeCompare(b.seat));
      for (const v of essosVassals) {
        const vLabel = `${v.seat} (substitui ${v.name})`;
        if (!q || vLabel.toLowerCase().includes(q) || er.name.toLowerCase().includes(q)) {
          essosOptions.push(
            `<option value="${escapeHtml(v.id)}" data-region-id="${escapeHtml(v.regionId)}" data-seat="${escapeHtml(v.seat)}">${escapeHtml(vLabel)}</option>`,
          );
        }
      }
    }
    if (essosOptions.length > 0) {
      parts.push(`<optgroup label="Essos">${essosOptions.join('')}</optgroup>`);
    }
  }

  els.rpHouseLocation.innerHTML = parts.join('');
  if (selectedLocationId) {
    els.rpHouseLocation.value = selectedLocationId;
  } else if (q) {
    const firstMatch = els.rpHouseLocation.querySelector('option[value]:not([value=""])');
    if (firstMatch) els.rpHouseLocation.value = firstMatch.value;
  } else {
    els.rpHouseLocation.value = '';
  }
}

function getAssignableGuildRoles(overrideRoles = null) {
  const source = Array.isArray(overrideRoles) && overrideRoles.length > 0
    ? overrideRoles
    : state.guild?.roles || [];
  return source.filter((r) => r && r.name !== '@everyone');
}

let rpGuildRolesCache = [];

function populateRpHouseRoleOptions(selectedRoleId = '', overrideRoles = null) {
  const sel = els.rpHouseRoleId;
  if (!sel) return;
  if (Array.isArray(overrideRoles) && overrideRoles.length > 0) {
    rpGuildRolesCache = overrideRoles;
  }
  const roles = getAssignableGuildRoles(rpGuildRolesCache);
  const current = String(selectedRoleId || '').trim();
  const hasMatch = Boolean(current && roles.some((r) => r.id === current));
  const options = roles
    .map((r) => `<option value="${escapeHtml(r.id)}" ${r.id === current ? 'selected' : ''}>${escapeHtml(r.name)}</option>`)
    .join('');
  const fallbackOption =
    current && !hasMatch ? `<option value="${escapeHtml(current)}" selected>Cargo (${escapeHtml(current)})</option>` : '';
  sel.innerHTML = `<option value="">Nenhum cargo vinculado</option>${options}${fallbackOption}`;
  sel.value = current;
}

function resetRpHouseForm() {
  if (!els.rpHouseForm) return;
  els.rpHouseId.value = '';
  els.rpHouseName.value = '';
  if (els.rpHouseLord) els.rpHouseLord.value = '';
  els.rpHouseMotto.value = '';
  els.rpHouseSeat.value = '';
  if (els.rpHouseMaxSlots) els.rpHouseMaxSlots.value = '';
  if (els.rpHouseSlots) els.rpHouseSlots.value = '';
  populateRpHouseRoleOptions('');
  if (els.rpHouseDescription) els.rpHouseDescription.value = '';
  if (els.rpHouseFamilyTree) els.rpHouseFamilyTree.value = '';
  els.rpHouseCrest.value = '';
  if (els.rpHouseCrestFile) els.rpHouseCrestFile.value = '';
  if (els.rpHouseLocationSearch) els.rpHouseLocationSearch.value = '';
  if (els.rpHouseSovereign) els.rpHouseSovereign.checked = false;
  if (els.rpHouseIsRoyal) els.rpHouseIsRoyal.checked = false;
  if (els.rpHousePlayable) els.rpHousePlayable.checked = false;
  if (els.rpHouseNoLord) els.rpHouseNoLord.checked = false;
  if (els.rpHouseRequiresApproval) els.rpHouseRequiresApproval.checked = false;
  els.rpHouseRegion.value = 'stark';
  populateRpLocationOptions('', '');
  syncRpCrestPreview('');
  els.rpHouseReset?.classList.add('hidden');
}

function buildCombinedRpHousesList(savedHouses) {
  const saved = Array.isArray(savedHouses) ? savedHouses : [];
  const overriddenLocations = new Set(saved.map((h) => h.locationId).filter(Boolean));
  const data = window.WESTEROS_DATA;
  const combined = saved.map((h) => ({ ...h, isSaved: true }));

  if (data?.vassalHouses) {
    for (const v of data.vassalHouses) {
      if (overriddenLocations.has(v.id)) continue;
      combined.push({
        id: '',
        vassalId: v.id,
        name: v.name,
        lord: '',
        motto: '',
        crestUrl: '',
        regionId: v.regionId,
        locationId: v.id,
        seat: v.seat,
        playable: false,
        isSaved: false,
      });
    }
  }
  return combined;
}

function renderRpHousesList(houses) {
  rpHousesCache = Array.isArray(houses) ? houses : [];
  const combined = buildCombinedRpHousesList(rpHousesCache);
  const q = (els.rpHousesFilter?.value || '').trim().toLowerCase();
  const regionNames = new Map((window.WESTEROS_DATA?.greatHouses || []).map((g) => [g.id, g.regionName]));

  const filtered = q
    ? combined.filter((h) => {
        const regName = regionNames.get(h.regionId) || h.regionId;
        return (
          h.name.toLowerCase().includes(q) ||
          (h.seat || '').toLowerCase().includes(q) ||
          (h.lord || '').toLowerCase().includes(q) ||
          regName.toLowerCase().includes(q)
        );
      })
    : combined;

  if (els.rpHousesCount) els.rpHousesCount.textContent = String(filtered.length);
  if (!els.rpHousesList) return;

  const roleNameById = new Map(getAssignableGuildRoles(rpGuildRolesCache).map((r) => [r.id, r.name]));

  els.rpHousesList.innerHTML = filtered
    .map((h) => {
      const regName = regionNames.get(h.regionId) || h.regionId;
      const roleName = h.roleId ? roleNameById.get(h.roleId) || h.roleId : '';
      const editAttr = h.isSaved
        ? `data-rp-edit="${escapeHtml(h.id)}"`
        : `data-rp-edit-vassal="${escapeHtml(h.vassalId)}"`;
      return `
      <div class="rp-house-row">
        <div class="rp-house-crest-wrap">
          ${h.crestUrl ? `<img src="${escapeHtml(h.crestUrl)}" alt="" class="rp-house-crest" />` : '<span class="rp-house-crest-placeholder">⚔</span>'}
        </div>
        <div class="rp-house-info">
          <div class="rp-house-title-line">
            <strong>${escapeHtml(h.name)}</strong>
            ${h.isRoyal ? '<span class="rp-sovereign-badge">Casa Real</span>' : ''}
            ${h.sovereign ? '<span class="rp-sovereign-badge">Soberana</span>' : ''}
            ${h.playable ? '<span class="rp-playable-badge">Jogável</span>' : ''}
            ${h.noLord ? '<span class="rp-sovereign-badge">Sem Lorde</span>' : ''}
          </div>
          <small>${escapeHtml(h.seat || regName)} · ${escapeHtml(regName)}${roleName ? ` · @${escapeHtml(roleName)}` : ''}${h.noLord ? ' · Sem Lorde' : h.lord ? ` · ${h.isRoyal ? 'Rei/Rainha' : 'Lorde'}: ${escapeHtml(h.lord)}` : ''}${h.motto ? ` · "${escapeHtml(h.motto)}"` : ''}</small>
        </div>
        <div class="rp-house-actions">
          <button type="button" class="btn-secondary btn-xs" ${editAttr}>Editar</button>
          ${h.isSaved ? `<button type="button" class="btn-secondary btn-xs btn-danger-soft" data-rp-delete="${escapeHtml(h.id)}">Excluir</button>` : ''}
        </div>
      </div>
    `;
    })
    .join('');
}

async function openRpSettingsModal() {
  els.rpSettingsModal?.classList.remove('hidden');
  rpGuildRolesCache = [];
  resetRpHouseForm();
  resetGlobalSheetsConfirmUi();
  try {
    const guildParam = state.currentGuildId ? `?guildId=${encodeURIComponent(state.currentGuildId)}` : '';
    const [housesRes, settingsRes] = await Promise.all([
      fetch(`/api/rp-houses${guildParam}`),
      fetch(`/api/rp-settings${guildParam}`),
    ]);
    const data = await housesRes.json();
    if (!housesRes.ok) throw new Error(data.error || 'Erro ao carregar casas.');
    const warn = document.getElementById('rp-storage-warning');
    if (warn) {
      const isDatabaseConnected = data.storage === 'supabase';
      warn.classList.toggle('hidden', isDatabaseConnected);
      if (!isDatabaseConnected) {
        warn.textContent =
          'Aviso: Supabase desconectado. Confira SUPABASE_URL e SUPABASE_SECRET_KEY no Render para evitar perda de dados entre deploys.';
      }
    }
    if (Array.isArray(data.roles)) {
      populateRpHouseRoleOptions('', data.roles);
    } else {
      populateRpHouseRoleOptions('');
    }
    renderRpHousesList(data.houses);

    if (settingsRes.ok) {
      const sData = await settingsRes.json();
      const s = sData.settings || {};
      const histTitle = document.getElementById('rp-history-title');
      const histContent = document.getElementById('rp-history-content');
      if (histTitle) histTitle.value = s.historyTitle || "História — Dragon's Legacy";
      if (histContent) histContent.value = s.historyContent || '';
    }
  } catch (err) {
    showToast(err.message, true);
  }
}

function closeRpSettingsModal() {
  els.rpSettingsModal?.classList.add('hidden');
}

async function loadRpTitleRoles() {
  const grid = document.getElementById('rp-title-roles-grid');
  if (!grid) return;
  try {
    const guildParam = state.currentGuildId ? `?guildId=${encodeURIComponent(state.currentGuildId)}` : '';
    const res = await fetch(`/api/rp-title-roles${guildParam}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Erro ao carregar cargos.');
    const roles = getAssignableGuildRoles(data.roles || rpGuildRolesCache);
    const map = data.titleRoles || {};
    grid.innerHTML = (data.titles || [])
      .map((t) => {
        const options = roles
          .map((r) => `<option value="${escapeHtml(r.id)}" ${map[t.id] === r.id ? 'selected' : ''}>${escapeHtml(r.name)}</option>`)
          .join('');
        return `
          <label class="field">
            <span>${escapeHtml(t.label)}${t.staffOnly ? ' (Staff)' : ''}</span>
            <select data-title-role="${escapeHtml(t.id)}">
              <option value="">Nenhum cargo vinculado</option>
              ${options}
            </select>
          </label>`;
      })
      .join('');
  } catch (err) {
    showToast(err.message, true);
  }
}

document.getElementById('rp-title-roles-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const titleRoles = {};
  document.querySelectorAll('[data-title-role]').forEach((sel) => {
    if (sel.value) titleRoles[sel.getAttribute('data-title-role')] = sel.value;
  });
  try {
    const res = await fetch('/api/rp-title-roles', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guildId: state.currentGuildId, titleRoles }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Erro ao salvar cargos.');
    showToast('Cargos salvos com sucesso!', false, { durationMs: 2000, variant: 'top-success' });
  } catch (err) {
    showToast(err.message, true);
  }
});

async function loadRpBlessingSlots() {
  const container = document.getElementById('rp-blessing-slots-container');
  if (!container) return;
  try {
    const guildParam = state.currentGuildId ? `?guildId=${encodeURIComponent(state.currentGuildId)}` : '';
    const res = await fetch(`/api/rp-blessing-slots${guildParam}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Erro ao carregar vagas das bênçãos.');
    const categories = data.categories || [];
    const blessings = data.blessings || [];
    const slotsMap = data.blessingSlots || {};
    const occMap = data.occupancy || {};

    container.innerHTML = categories
      .map((cat) => {
        const items = blessings.filter((b) => b.category === cat.id);
        const rows = items
          .map((b) => {
            const val = slotsMap[b.id] !== undefined && slotsMap[b.id] !== null ? String(slotsMap[b.id]) : '';
            const used = Number(occMap[b.id] || 0);
            const limitText = val === '' ? `${used}/∞` : `${used}/${val}`;
            return `
              <label class="rp-blessing-slot-row">
                <span class="rp-blessing-slot-name">
                  <strong>${escapeHtml(b.label)}</strong>
                  <small class="rp-blessing-occ">Em uso: ${escapeHtml(limitText)}</small>
                </span>
                <input
                  type="number"
                  min="0"
                  max="200"
                  placeholder="∞"
                  value="${escapeHtml(val)}"
                  data-blessing-slot="${escapeHtml(b.id)}"
                />
              </label>`;
          })
          .join('');
        return `
          <section class="rp-blessing-category">
            <h4>${escapeHtml(cat.label)}</h4>
            <div class="rp-blessing-grid">${rows}</div>
          </section>`;
      })
      .join('');
  } catch (err) {
    showToast(err.message, true);
  }
}

document.getElementById('rp-blessing-slots-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const blessingSlots = {};
  document.querySelectorAll('[data-blessing-slot]').forEach((input) => {
    const raw = String(input.value || '').trim();
    if (raw !== '') {
      blessingSlots[input.getAttribute('data-blessing-slot')] = Number(raw);
    }
  });
  try {
    const res = await fetch('/api/rp-blessing-slots', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guildId: state.currentGuildId, blessingSlots }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Erro ao salvar vagas das bênçãos.');
    showToast('Vagas das bênçãos salvas com sucesso!', false, { durationMs: 2000, variant: 'top-success' });
    loadRpBlessingSlots();
  } catch (err) {
    showToast(err.message, true);
  }
});

els.rpSettingsBtn?.addEventListener('click', openRpSettingsModal);
els.rpSettingsModal?.addEventListener('click', (e) => {
  if (e.target.closest('[data-close-rp-settings]')) closeRpSettingsModal();
});
els.rpHousesFilter?.addEventListener('input', () => renderRpHousesList(rpHousesCache));
els.rpHouseReset?.addEventListener('click', resetRpHouseForm);
els.rpHouseLocationSearch?.addEventListener('input', () => {
  const prev = els.rpHouseLocation?.value || '';
  populateRpLocationOptions(els.rpHouseLocationSearch.value, prev);
  const opt = els.rpHouseLocation?.selectedOptions?.[0];
  const regId = opt?.getAttribute('data-region-id');
  const seat = opt?.getAttribute('data-seat');
  if (regId && els.rpHouseRegion) els.rpHouseRegion.value = regId;
  if (seat && els.rpHouseSeat) els.rpHouseSeat.value = seat;
});
els.rpHouseLocation?.addEventListener('change', () => {
  const opt = els.rpHouseLocation.selectedOptions?.[0];
  const regId = opt?.getAttribute('data-region-id');
  const seat = opt?.getAttribute('data-seat');
  if (regId && els.rpHouseRegion) els.rpHouseRegion.value = regId;
  if (seat && els.rpHouseSeat) els.rpHouseSeat.value = seat;
});
els.rpHouseCrest?.addEventListener('input', () => syncRpCrestPreview(els.rpHouseCrest.value));
els.rpHouseCrestClear?.addEventListener('click', () => {
  if (els.rpHouseCrest) els.rpHouseCrest.value = '';
  if (els.rpHouseCrestFile) els.rpHouseCrestFile.value = '';
  syncRpCrestPreview('');
});
els.rpHouseCrestFile?.addEventListener('change', async () => {
  const file = els.rpHouseCrestFile.files?.[0];
  if (!file) return;
  try {
    const dataUrl = await resizeCrestFileToDataUrl(file, 256);
    if (els.rpHouseCrest) els.rpHouseCrest.value = dataUrl;
    syncRpCrestPreview(dataUrl);
  } catch (err) {
    showToast(err.message, true);
  }
});

els.rpHouseIsRoyal?.addEventListener('change', () => {
  if (els.rpHouseIsRoyal.checked && els.rpHouseNoLord) {
    els.rpHouseNoLord.checked = false;
  }
});
els.rpHouseNoLord?.addEventListener('change', () => {
  if (els.rpHouseNoLord.checked && els.rpHouseIsRoyal) {
    els.rpHouseIsRoyal.checked = false;
  }
});

els.rpHouseForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = els.rpHouseId.value.trim();
  const payload = {
    guildId: state.currentGuildId,
    name: els.rpHouseName.value.trim(),
    regionId: els.rpHouseRegion.value,
    locationId: els.rpHouseLocation?.value || '',
    lord: els.rpHouseLord?.value.trim() || '',
    motto: els.rpHouseMotto.value.trim(),
    seat: els.rpHouseSeat.value.trim(),
    maxSlots: els.rpHouseMaxSlots?.value !== '' ? Number(els.rpHouseMaxSlots.value) : 4,
    slots: els.rpHouseSlots?.value.trim() || '',
    roleId: els.rpHouseRoleId?.value.trim() || '',
    description: els.rpHouseDescription?.value.trim() || '',
    crestUrl: els.rpHouseCrest.value.trim(),
    playable: Boolean(els.rpHousePlayable?.checked),
    isRoyal: Boolean(els.rpHouseIsRoyal?.checked),
    noLord: Boolean(els.rpHouseNoLord?.checked),
    requiresApproval: Boolean(els.rpHouseRequiresApproval?.checked),
    sovereign: Boolean(els.rpHouseSovereign?.checked),
  };
  try {
    const url = id ? `/api/rp-houses/${encodeURIComponent(id)}` : '/api/rp-houses';
    const res = await fetch(url, {
      method: id ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Erro ao salvar casa.');
    renderRpHousesList(data.houses);
    resetRpHouseForm();
    if (typeof window.refreshWesterosRpHouses === 'function') window.refreshWesterosRpHouses();
    if (typeof window.refreshPlayableHousesTab === 'function') window.refreshPlayableHousesTab();
    showToast(id ? 'Casa atualizada com sucesso!' : 'Casa salva com sucesso!', false, {
      durationMs: 2000,
      variant: 'top-success',
    });
  } catch (err) {
    showToast(err.message, true);
  }
});

els.rpHousesList?.addEventListener('click', async (e) => {
  const editId = e.target.closest('[data-rp-edit]')?.getAttribute('data-rp-edit');
  if (editId) {
    const house = rpHousesCache.find((h) => h.id === editId);
    if (!house) return;
    els.rpHouseId.value = house.id;
    els.rpHouseName.value = house.name;
    els.rpHouseRegion.value = house.regionId;
    if (els.rpHouseLocationSearch) els.rpHouseLocationSearch.value = '';
    populateRpLocationOptions('', house.locationId || '');
    if (els.rpHouseLord) els.rpHouseLord.value = house.lord || '';
    els.rpHouseMotto.value = house.motto || '';
    els.rpHouseSeat.value = house.seat || '';
    if (els.rpHouseMaxSlots) {
      els.rpHouseMaxSlots.value =
        house.maxSlots !== undefined && house.maxSlots !== null ? String(house.maxSlots) : '4';
    }
    if (els.rpHouseSlots) els.rpHouseSlots.value = house.slots || '';
    populateRpHouseRoleOptions(house.roleId || '');
    if (els.rpHouseDescription) els.rpHouseDescription.value = house.description || '';
    els.rpHouseCrest.value = house.crestUrl || '';
    if (els.rpHouseSovereign) els.rpHouseSovereign.checked = Boolean(house.sovereign);
    if (els.rpHouseIsRoyal) els.rpHouseIsRoyal.checked = Boolean(house.isRoyal);
    if (els.rpHousePlayable) els.rpHousePlayable.checked = Boolean(house.playable);
    if (els.rpHouseNoLord) els.rpHouseNoLord.checked = Boolean(house.noLord);
    if (els.rpHouseRequiresApproval) els.rpHouseRequiresApproval.checked = Boolean(house.requiresApproval);
    syncRpCrestPreview(house.crestUrl || '');
    els.rpHouseReset?.classList.remove('hidden');
    return;
  }

  const vassalId = e.target.closest('[data-rp-edit-vassal]')?.getAttribute('data-rp-edit-vassal');
  if (vassalId) {
    const v = window.WESTEROS_DATA?.vassalHouses?.find((item) => item.id === vassalId);
    if (!v) return;
    els.rpHouseId.value = '';
    els.rpHouseName.value = v.name;
    els.rpHouseRegion.value = v.regionId;
    if (els.rpHouseLocationSearch) els.rpHouseLocationSearch.value = '';
    populateRpLocationOptions('', v.id);
    if (els.rpHouseLord) els.rpHouseLord.value = '';
    els.rpHouseMotto.value = v.motto || '';
    els.rpHouseSeat.value = v.seat || '';
    if (els.rpHouseMaxSlots) els.rpHouseMaxSlots.value = '4';
    if (els.rpHouseSlots) els.rpHouseSlots.value = '';
    populateRpHouseRoleOptions('');
    if (els.rpHouseDescription) els.rpHouseDescription.value = v.description || '';
    if (els.rpHouseFamilyTree) els.rpHouseFamilyTree.value = '';
    els.rpHouseCrest.value = v.crestUrl || '';
    if (els.rpHouseSovereign) els.rpHouseSovereign.checked = false;
    if (els.rpHouseIsRoyal) els.rpHouseIsRoyal.checked = false;
    if (els.rpHousePlayable) els.rpHousePlayable.checked = false;
    if (els.rpHouseNoLord) els.rpHouseNoLord.checked = false;
    if (els.rpHouseRequiresApproval) els.rpHouseRequiresApproval.checked = false;
    syncRpCrestPreview(v.crestUrl || '');
    els.rpHouseReset?.classList.remove('hidden');
    return;
  }

  const deleteId = e.target.closest('[data-rp-delete]')?.getAttribute('data-rp-delete');
  if (deleteId) {
    try {
      const guildParam = state.currentGuildId ? `?guildId=${encodeURIComponent(state.currentGuildId)}` : '';
      const res = await fetch(`/api/rp-houses/${encodeURIComponent(deleteId)}${guildParam}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erro ao remover casa.');
      renderRpHousesList(data.houses);
      if (typeof window.refreshWesterosRpHouses === 'function') window.refreshWesterosRpHouses();
    if (typeof window.refreshPlayableHousesTab === 'function') window.refreshPlayableHousesTab();
      showToast('Casa removida.');
    } catch (err) {
      showToast(err.message, true);
    }
  }
});

const GLOBAL_RESET_ALLOWED_USER_ID = '931759237045047328';
const GLOBAL_RESET_CONFIRM_PHRASE = 'RESETAR TODAS AS FICHAS';
let rpGlobalOptionsAllowed = false;

function isCurrentUserAllowedForGlobalReset() {
  return String(currentAuthSession?.user?.id || '') === GLOBAL_RESET_ALLOWED_USER_ID && rpGlobalOptionsAllowed;
}

function updateGlobalResetFinalButtonState() {
  const checkEl = document.getElementById('rp-global-reset-check');
  const phraseEl = document.getElementById('rp-global-reset-phrase');
  const finalBtn = document.getElementById('rp-global-reset-confirm-btn');
  if (!finalBtn) return;
  const phraseOk = String(phraseEl?.value || '').trim().toUpperCase() === GLOBAL_RESET_CONFIRM_PHRASE;
  finalBtn.disabled = !(isCurrentUserAllowedForGlobalReset() && Boolean(checkEl?.checked) && phraseOk);
}

function resetGlobalSheetsConfirmUi() {
  const box = document.getElementById('rp-global-reset-confirm-box');
  const checkEl = document.getElementById('rp-global-reset-check');
  const phraseEl = document.getElementById('rp-global-reset-phrase');
  const step1Btn = document.getElementById('rp-global-reset-step1-btn');
  box?.classList.add('hidden');
  if (checkEl) checkEl.checked = false;
  if (phraseEl) phraseEl.value = '';
  if (step1Btn) step1Btn.disabled = !isCurrentUserAllowedForGlobalReset();
  updateGlobalResetFinalButtonState();
}

async function loadRpGlobalOptions() {
  const countEl = document.getElementById('rp-global-active-count');
  const authNote = document.getElementById('rp-global-auth-note');
  const step1Btn = document.getElementById('rp-global-reset-step1-btn');
  rpGlobalOptionsAllowed = false;
  resetGlobalSheetsConfirmUi();
  if (countEl) countEl.textContent = '…';
  try {
    const guildParam = state.currentGuildId ? `?guildId=${encodeURIComponent(state.currentGuildId)}` : '';
    const res = await fetch(`/api/rp-global-options${guildParam}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Erro ao carregar opções globais.');
    rpGlobalOptionsAllowed = Boolean(data.allowed) && String(currentAuthSession?.user?.id || '') === GLOBAL_RESET_ALLOWED_USER_ID;
    if (countEl) countEl.textContent = String(data.activeSheetCount ?? 0);
    if (authNote) authNote.classList.toggle('hidden', rpGlobalOptionsAllowed);
    if (step1Btn) step1Btn.disabled = !rpGlobalOptionsAllowed;
    updateGlobalResetFinalButtonState();
  } catch (err) {
    if (countEl) countEl.textContent = '—';
    showToast(err.message, true);
  }
}

document.getElementById('rp-global-reset-step1-btn')?.addEventListener('click', () => {
  if (!isCurrentUserAllowedForGlobalReset()) {
    showToast('Apenas o usuário autorizado do Discord pode executar esta ação.', true);
    return;
  }
  const box = document.getElementById('rp-global-reset-confirm-box');
  box?.classList.remove('hidden');
  updateGlobalResetFinalButtonState();
  document.getElementById('rp-global-reset-phrase')?.focus();
});

document.getElementById('rp-global-reset-cancel-btn')?.addEventListener('click', resetGlobalSheetsConfirmUi);
document.getElementById('rp-global-reset-check')?.addEventListener('change', updateGlobalResetFinalButtonState);
document.getElementById('rp-global-reset-phrase')?.addEventListener('input', updateGlobalResetFinalButtonState);

document.getElementById('rp-global-reset-confirm-btn')?.addEventListener('click', async () => {
  if (!isCurrentUserAllowedForGlobalReset()) {
    showToast('Apenas o usuário autorizado do Discord pode executar esta ação.', true);
    return;
  }
  const checkEl = document.getElementById('rp-global-reset-check');
  const phraseEl = document.getElementById('rp-global-reset-phrase');
  const finalBtn = document.getElementById('rp-global-reset-confirm-btn');
  const confirmPhrase = String(phraseEl?.value || '').trim();
  if (!checkEl?.checked || confirmPhrase.toUpperCase() !== GLOBAL_RESET_CONFIRM_PHRASE) {
    showToast(`Confirme a caixa e digite "${GLOBAL_RESET_CONFIRM_PHRASE}".`, true);
    return;
  }

  if (finalBtn) {
    finalBtn.disabled = true;
    finalBtn.textContent = 'Resetando fichas…';
  }
  try {
    const res = await fetch('/api/rp-global-options/reset-all-sheets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        guildId: state.currentGuildId,
        confirmStep1: true,
        confirmPhrase,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Erro ao resetar todas as fichas.');
    if (Array.isArray(data.houses)) renderRpHousesList(data.houses);
    if (typeof window.refreshWesterosRpHouses === 'function') window.refreshWesterosRpHouses();
    if (typeof window.refreshPlayableHousesTab === 'function') window.refreshPlayableHousesTab();
    if (currentAuthSession?.authorized) loadGestaoPlayersTab();
    showToast(`Reset global concluído: ${data.resetCount ?? 0} ficha(s) arquivada(s).`, false, {
      durationMs: 3200,
      variant: 'top-success',
    });
    await loadRpGlobalOptions();
  } catch (err) {
    showToast(err.message, true);
  } finally {
    if (finalBtn) finalBtn.textContent = 'Confirmar Reset Global';
    updateGlobalResetFinalButtonState();
  }
});

// RP Modal Sub-tabs (Casas, História, Cargos, Bênçãos, Opções Globais)
document.querySelectorAll('[data-rp-modal-tab]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const tab = btn.dataset.rpModalTab;
    document.querySelectorAll('[data-rp-modal-tab]').forEach((b) => b.classList.toggle('is-active', b === btn));
    document.getElementById('rp-pane-casas')?.classList.toggle('hidden', tab !== 'casas');
    document.getElementById('rp-pane-historia')?.classList.toggle('hidden', tab !== 'historia');
    document.getElementById('rp-pane-cargos')?.classList.toggle('hidden', tab !== 'cargos');
    document.getElementById('rp-pane-bencaos')?.classList.toggle('hidden', tab !== 'bencaos');
    document.getElementById('rp-pane-globais')?.classList.toggle('hidden', tab !== 'globais');
    if (tab !== 'globais') resetGlobalSheetsConfirmUi();
    if (tab === 'cargos') loadRpTitleRoles();
    if (tab === 'bencaos') loadRpBlessingSlots();
    if (tab === 'globais') loadRpGlobalOptions();
  });
});

async function saveRpTextSettings(payload, successMsg) {
  try {
    const res = await fetch('/api/rp-settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guildId: state.currentGuildId, ...payload }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Erro ao salvar configurações.');
    if (typeof window.refreshPublicRpSettings === 'function') window.refreshPublicRpSettings();
    showToast(successMsg, false, { durationMs: 2000, variant: 'top-success' });
    return data.settings || true;
  } catch (err) {
    showToast(err.message, true);
    return null;
  }
}

document.getElementById('rp-history-form')?.addEventListener('submit', (e) => {
  e.preventDefault();
  saveRpTextSettings(
    {
      historyTitle: document.getElementById('rp-history-title')?.value || '',
      historyContent: document.getElementById('rp-history-content')?.value || '',
    },
    'História salva com sucesso!',
  );
});

// Landing Tabs (Mapa, Casas, Sistemas, História)
let publicPlayableHouses = [];

function getRegionLabel(regionId) {
  if (!regionId || regionId === 'none') return 'Sem território';
  const great = window.WESTEROS_DATA?.greatHouses?.find((g) => g.id === regionId);
  if (great) return great.regionName;
  const essos = window.WESTEROS_DATA?.essosRegions?.find((e) => e.id === regionId);
  return essos ? essos.name : regionId;
}

function openPlayableHouseDetail(houseId) {
  const listView = document.getElementById('casas-list-view');
  const detailView = document.getElementById('casas-detail-view');
  const house = publicPlayableHouses.find((h) => h.id === houseId);
  if (!listView || !detailView || !house) return;

  const regionLabel = getRegionLabel(house.regionId);
  const activeMembers = Array.isArray(house.activeMembers) ? house.activeMembers : [];
  const pendingMembers = Array.isArray(house.pendingMembers) ? house.pendingMembers : [];
  const allHouseMembers = [...activeMembers, ...pendingMembers];
  const hasLord = !house.noLord && (allHouseMembers.some((m) => Boolean(m?.isLord)) || Boolean(house.lord && String(house.lord).trim()));
  const nonLordCount = house.noLord ? allHouseMembers.length : allHouseMembers.filter((m) => !m?.isLord).length;
  const memberMax = house.maxSlots > 0 ? (house.noLord ? house.maxSlots : Math.max(0, house.maxSlots - 1)) : 0;
  const leaderSlotLabel = house.isRoyal ? 'Rei/Rainha' : 'Lorde/Lady Soberano(a)';
  const liveSlots =
    house.maxSlots > 0
      ? house.noLord
        ? `${house.occupiedCount || 0}/${house.maxSlots} ocupadas (somente membros · Sem Lorde)`
        : `${house.occupiedCount || 0}/${house.maxSlots} ocupadas (${nonLordCount}/${memberMax} membros · ${hasLord ? 1 : 0}/1 ${leaderSlotLabel})`
      : house.noLord
        ? 'Vagas abertas (somente membros · Sem Lorde)'
        : house.slots || 'Vagas abertas';
  const activeHtml = activeMembers.length
    ? `<ul class="house-roster-list">${activeMembers
        .map(
          (m) =>
            `<li><strong>${escapeHtml(m.characterName || (m.userId ? `Jogador (${m.userId})` : 'Integrante'))}</strong>${m.title ? ` — ${escapeHtml(m.title)}` : ''}</li>`,
        )
        .join('')}</ul>`
    : '<p>Nenhum integrante ativo registrado ainda.</p>';
  const pendingHtml = pendingMembers.length
    ? `<p><strong>Em cadastro:</strong> ${pendingMembers.map((m) => escapeHtml(m.characterName || (m.userId ? `ID ${m.userId}` : 'Reserva'))).join(', ')}</p>`
    : '';

  detailView.innerHTML = `
    <button type="button" id="casas-back-btn" class="btn-secondary casas-back-btn">← Voltar para Casas</button>
    <article class="house-page-card">
      <header class="house-page-header">
        <div class="house-page-crest-wrap">
          ${house.crestUrl ? `<img src="${escapeHtml(house.crestUrl)}" alt="${escapeHtml(house.name)}" class="house-page-crest" />` : '<span class="rp-house-crest-placeholder">⚔</span>'}
        </div>
        <div class="house-page-title-block">
          <div class="house-page-badges">
            ${house.isRoyal ? '<span class="rp-sovereign-badge">Casa Real</span>' : ''}
            ${house.sovereign ? '<span class="rp-sovereign-badge">Soberana</span>' : ''}
            <span class="rp-playable-badge">Jogável</span>
            ${house.noLord ? '<span class="rp-sovereign-badge">Sem Lorde</span>' : ''}
            ${house.requiresApproval ? '<span class="rp-sovereign-badge">Indisponível</span>' : ''}
          </div>
          <h2>${escapeHtml(house.name)}</h2>
          <p class="house-page-sub">${escapeHtml(regionLabel)}${house.seat ? ` · ${escapeHtml(house.seat)}` : ''}</p>
          ${house.motto ? `<p class="house-page-motto">"${escapeHtml(house.motto)}"</p>` : ''}
        </div>
      </header>

      <div class="house-page-stats">
        <div class="house-stat-box">
          <span>${house.isRoyal ? 'Rei/Rainha atual' : 'Lorde atual'}</span>
          <strong>${escapeHtml(house.noLord ? 'Sem Lorde' : house.lord || 'Não definido')}</strong>
        </div>
        <div class="house-stat-box">
          <span>Vagas em tempo real</span>
          <strong>${escapeHtml(liveSlots)}</strong>
        </div>
        <div class="house-stat-box">
          <span>Sede / Localidade</span>
          <strong>${escapeHtml(house.seat || regionLabel)}</strong>
        </div>
      </div>

      <section class="house-page-section">
        <h3>Integrantes Ativos (${activeMembers.length})</h3>
        ${activeHtml}
        ${pendingHtml}
      </section>

      <section class="house-page-section">
        <h3>Descrição</h3>
        <p>${house.description ? escapeHtml(house.description).replace(/\n/g, '<br />') : 'Nenhuma descrição cadastrada.'}</p>
      </section>
    </article>
  `;

  listView.classList.add('hidden');
  detailView.classList.remove('hidden');
  triggerTabEnter(detailView);
  detailView.querySelector('#casas-back-btn')?.addEventListener('click', () => {
    detailView.classList.add('hidden');
    listView.classList.remove('hidden');
    triggerTabEnter(listView);
  });
}

async function renderPlayableHousesTab() {
  const grid = document.getElementById('playable-houses-grid');
  const listView = document.getElementById('casas-list-view');
  const detailView = document.getElementById('casas-detail-view');
  if (!grid) return;

  try {
    const res = await fetch('/api/public/rp-houses', { cache: 'no-store' });
    const data = await res.json();
    const houses = Array.isArray(data.houses) ? data.houses : [];
    publicPlayableHouses = houses.filter((h) => h.playable);
  } catch {
    publicPlayableHouses = [];
  }

  detailView?.classList.add('hidden');
  listView?.classList.remove('hidden');

  if (publicPlayableHouses.length === 0) {
    grid.innerHTML = '<div class="coming-soon-card"><p>Nenhuma casa marcada como jogável no momento.</p></div>';
    return;
  }

  grid.innerHTML = publicPlayableHouses
    .map((h) => {
      const reg = getRegionLabel(h.regionId);
      return `
        <button type="button" class="playable-house-card" data-open-house="${escapeHtml(h.id)}">
          <div class="playable-card-crest-wrap">
            ${h.crestUrl ? `<img src="${escapeHtml(h.crestUrl)}" alt="" class="playable-card-crest" />` : '<span class="rp-house-crest-placeholder">⚔</span>'}
          </div>
          <div class="playable-card-body">
            <div class="rp-house-title-line">
              <strong>${escapeHtml(h.name)}</strong>
              ${h.sovereign ? '<span class="rp-sovereign-badge">Soberana</span>' : ''}
            </div>
            <small>${escapeHtml(reg)}${h.seat ? ` · ${escapeHtml(h.seat)}` : ''}</small>
            ${h.description ? `<p class="playable-card-desc">${escapeHtml(h.description)}</p>` : ''}
            <div class="playable-card-meta">
              <span>Lorde: ${escapeHtml(h.lord || 'Não definido')}</span>
              ${h.slots ? `<span class="rp-playable-badge">${escapeHtml(h.slots)}</span>` : ''}
            </div>
          </div>
        </button>
      `;
    })
    .join('');
}

window.refreshPlayableHousesTab = renderPlayableHousesTab;

async function renderPublicRpSettings() {
  const histTab = document.querySelector('#tab-historia .tab-container');
  if (!histTab) return;

  try {
    const res = await fetch('/api/public/rp-settings', { cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();
    const s = data.settings || {};

    histTab.innerHTML = s.historyContent
      ? `<article class="house-page-card"><h2>${escapeHtml(s.historyTitle || "História — Dragon's Legacy")}</h2><div class="lore-content">${escapeHtml(s.historyContent).replace(/\n/g, '<br />')}</div></article>`
      : `<div class="coming-soon-card"><h2>${escapeHtml(s.historyTitle || "História — Dragon's Legacy")}</h2><p>Crônicas e linha do tempo do servidor em breve.</p></div>`;
  } catch {
    // ignore
  }
}

window.refreshPublicRpSettings = renderPublicRpSettings;

function triggerTabEnter(el) {
  if (!el) return;
  el.classList.remove('is-tab-entering');
  void el.offsetWidth;
  el.classList.add('is-tab-entering');
}

const gestaoState = {
  players: [],
  summary: null,
  guildName: '',
  filter: 'all',
  search: '',
  loading: false,
  tickerId: null,
};

function formatPendingDuration(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  const pad = (n) => String(n).padStart(2, '0');
  if (days > 0) return `${days}d ${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`;
  return `${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`;
}

function formatDateTimeBr(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function stopGestaoTicker() {
  if (gestaoState.tickerId) {
    clearInterval(gestaoState.tickerId);
    gestaoState.tickerId = null;
  }
}

function updateGestaoLiveTimers() {
  const container = document.getElementById('gestao-players-list');
  if (!container) return;
  const now = Date.now();
  container.querySelectorAll('[data-pending-since]').forEach((el) => {
    const startedMs = Number(el.dataset.pendingSince);
    if (!Number.isFinite(startedMs)) return;
    const elapsed = Math.max(0, now - startedMs);
    el.textContent = formatPendingDuration(elapsed);
    const isPendingCreation = el.dataset.stage === 'pending_creation';
    el.classList.toggle('is-over-24h', isPendingCreation && elapsed >= 24 * 3600_000);
  });
}

function startGestaoTicker() {
  stopGestaoTicker();
  updateGestaoLiveTimers();
  gestaoState.tickerId = setInterval(() => {
    const tab = document.getElementById('tab-gestao');
    if (!tab || tab.classList.contains('hidden')) {
      stopGestaoTicker();
      return;
    }
    updateGestaoLiveTimers();
  }, 1000);
}

function renderGestaoPlayers() {
  const kpisEl = document.getElementById('gestao-kpis');
  const listEl = document.getElementById('gestao-players-list');
  const badgeEl = document.getElementById('gestao-analysis-badge');
  if (!listEl) return;

  const summary = gestaoState.summary || {
    total: 0,
    pendingCreation: 0,
    awaitingApproval: 0,
    over24h: 0,
    dmSent: 0,
  };

  if (badgeEl) badgeEl.textContent = String(summary.total || 0);

  if (kpisEl) {
    kpisEl.innerHTML = `
      <div class="gestao-kpi-card">
        <span class="gestao-kpi-label">Jogadores Em Análise</span>
        <strong class="gestao-kpi-value">${summary.total}</strong>
      </div>
      <div class="gestao-kpi-card">
        <span class="gestao-kpi-label">Pendentes Criar Ficha</span>
        <strong class="gestao-kpi-value">${summary.pendingCreation}</strong>
      </div>
      <div class="gestao-kpi-card ${summary.over24h > 0 ? 'is-alert' : ''}">
        <span class="gestao-kpi-label">Acima de 24h</span>
        <strong class="gestao-kpi-value">${summary.over24h}</strong>
      </div>
      <div class="gestao-kpi-card">
        <span class="gestao-kpi-label">Aguardando Aprovação</span>
        <strong class="gestao-kpi-value">${summary.awaitingApproval}</strong>
      </div>
    `;
  }

  if (gestaoState.loading) {
    listEl.innerHTML = '<div class="gestao-empty">Carregando jogadores em análise…</div>';
    return;
  }

  const query = gestaoState.search.trim().toLowerCase();
  const filtered = gestaoState.players.filter((p) => {
    if (gestaoState.filter === 'pending_creation' && p.stage !== 'pending_creation') return false;
    if (gestaoState.filter === 'awaiting_approval' && p.stage !== 'awaiting_approval') return false;
    if (gestaoState.filter === 'over24h' && !p.over24h) return false;
    if (!query) return true;
    const hay = [p.userId, p.displayName, p.username, p.characterName, p.houseName, p.statusLabel]
      .join(' ')
      .toLowerCase();
    return hay.includes(query);
  });

  if (filtered.length === 0) {
    listEl.innerHTML =
      gestaoState.players.length === 0
        ? '<div class="gestao-empty">Nenhum jogador pendente de criação ou aprovação de ficha no momento.</div>'
        : '<div class="gestao-empty">Nenhum jogador encontrado para o filtro ou ID informado.</div>';
    return;
  }

  const now = Date.now();
  const rowsHtml = filtered
    .map((p) => {
      const createdMs = new Date(p.createdAt).getTime();
      const elapsedMs = Number.isFinite(createdMs) ? Math.max(0, now - createdMs) : p.pendingSinceMs || 0;
      const isOver24h = p.stage === 'pending_creation' && elapsedMs >= 24 * 3600_000;
      const stageBadge =
        p.stage === 'pending_creation'
          ? `<span class="gestao-badge ${isOver24h ? 'is-danger' : 'is-pending'}">${
              p.hasThread ? 'Pendente criar ficha' : 'Tópico público não aberto'
            }</span>`
          : '<span class="gestao-badge is-review">Aguardando aprovação</span>';

      const dmBadge = p.dmWarnedAt
        ? `<span class="gestao-dm-note is-sent">DM 24h enviada (${escapeHtml(formatDateTimeBr(p.dmWarnedAt))})</span>`
        : p.stage === 'pending_creation'
          ? '<span class="gestao-dm-note">Aviso privado após 24h</span>'
          : '<span class="gestao-dm-note">Ficha enviada</span>';

      const avatarHtml = p.avatarUrl
        ? `<img src="${escapeHtml(p.avatarUrl)}" alt="" class="gestao-avatar" />`
        : `<div class="gestao-avatar gestao-avatar-fallback">${escapeHtml((p.displayName || '?').slice(0, 1).toUpperCase())}</div>`;

      const threadAction = p.threadUrl
        ? `<a href="${escapeHtml(p.threadUrl)}" target="_blank" rel="noopener noreferrer" class="gestao-link-btn">Abrir Tópico</a>`
        : '<span class="gestao-muted">Sem tópico</span>';

      const progressText = `Atributos: ${p.progress?.attributes ? 'OK' : 'Pendente'} · Habilidades: ${p.progress?.skillsCount ?? 0}/${p.progress?.skillsRequired ?? 5}`;

      return `
        <article class="gestao-player-card ${isOver24h ? 'is-over-24h' : ''}">
          <div class="gestao-player-main">
            ${avatarHtml}
            <div class="gestao-player-identity">
              <div class="gestao-player-title-row">
                <strong>${escapeHtml(p.displayName)}</strong>
                ${p.username ? `<span class="gestao-username">@${escapeHtml(p.username)}</span>` : ''}
                ${stageBadge}
              </div>
              <div class="gestao-player-meta">
                <button type="button" class="gestao-id-pill" data-copy-user-id="${escapeHtml(p.userId)}" title="Clique para copiar o ID do usuário">
                  ID: <code>${escapeHtml(p.userId)}</code>
                </button>
                <span><strong>Casa:</strong> ${escapeHtml(p.houseName)}</span>
                ${p.characterName ? `<span><strong>Personagem:</strong> ${escapeHtml(p.characterName)}</span>` : ''}
              </div>
              <div class="gestao-player-submeta">
                <span><strong>Reserva em:</strong> ${escapeHtml(formatDateTimeBr(p.createdAt))}</span>
                <span>${escapeHtml(progressText)}</span>
                ${dmBadge}
              </div>
            </div>
          </div>
          <div class="gestao-player-side">
            <div class="gestao-timer-box">
              <span class="gestao-timer-label">Tempo pendente</span>
              <strong
                class="gestao-timer-value ${isOver24h ? 'is-over-24h' : ''}"
                data-pending-since="${Number.isFinite(createdMs) ? createdMs : now}"
                data-stage="${escapeHtml(p.stage)}"
              >${escapeHtml(formatPendingDuration(elapsedMs))}</strong>
            </div>
            <div class="gestao-player-actions">
              ${threadAction}
            </div>
          </div>
        </article>
      `;
    })
    .join('');

  listEl.innerHTML = rowsHtml;
  startGestaoTicker();
}

async function loadGestaoPlayersTab() {
  if (!currentAuthSession?.authorized) return;
  gestaoState.loading = true;
  renderGestaoPlayers();

  try {
    const qs = state.currentGuildId ? `?guildId=${encodeURIComponent(state.currentGuildId)}` : '';
    const data = await api(`/api/rp-players-management${qs}`);
    gestaoState.players = Array.isArray(data.players) ? data.players : [];
    gestaoState.summary = data.summary || null;
    gestaoState.guildName = data.guildName || '';
  } catch (error) {
    gestaoState.players = [];
    const listEl = document.getElementById('gestao-players-list');
    if (listEl) {
      listEl.innerHTML = `<div class="gestao-empty is-error">${escapeHtml(error.message || 'Erro ao carregar gestão de jogadores.')}</div>`;
    }
    showToast(error.message || 'Erro ao carregar gestão de jogadores.', true);
    gestaoState.loading = false;
    return;
  }

  gestaoState.loading = false;
  renderGestaoPlayers();
}

function activateLandingTab(target) {
  if (target === 'gestao' && !currentAuthSession?.authorized) return;

  const btns = document.querySelectorAll('[data-landing-tab]');
  const mapWrap = document.querySelector('.landing-map-wrap');
  const searchBox = document.querySelector('.landing-search');
  const pages = {
    casas: document.getElementById('tab-casas'),
    sistemas: document.getElementById('tab-sistemas'),
    historia: document.getElementById('tab-historia'),
    gestao: document.getElementById('tab-gestao'),
  };

  btns.forEach((b) => b.classList.toggle('is-active', b.dataset.landingTab === target));

  const isMap = target === 'mapa';
  mapWrap?.classList.toggle('hidden', !isMap);
  searchBox?.classList.toggle('hidden', !isMap);
  if (isMap) triggerTabEnter(mapWrap);

  for (const [key, el] of Object.entries(pages)) {
    const active = key === target;
    el?.classList.toggle('hidden', !active);
    if (active) triggerTabEnter(el);
  }

  if (target !== 'gestao') stopGestaoTicker();

  if (target === 'casas') {
    renderPlayableHousesTab();
  } else if (target === 'sistemas') {
    window.initSystemsAtlas?.();
  } else if (target === 'historia') {
    renderPublicRpSettings();
  } else if (target === 'gestao') {
    loadGestaoPlayersTab();
  }
}

function initLandingTabs() {
  const btns = document.querySelectorAll('[data-landing-tab]');

  btns.forEach((btn) => {
    btn.addEventListener('click', () => {
      activateLandingTab(btn.dataset.landingTab);
    });
  });

  document.getElementById('gestao-refresh-btn')?.addEventListener('click', () => {
    loadGestaoPlayersTab();
  });

  document.getElementById('gestao-search-input')?.addEventListener('input', (e) => {
    gestaoState.search = e.target.value || '';
    renderGestaoPlayers();
  });

  document.getElementById('gestao-filter-pills')?.addEventListener('click', (e) => {
    const pill = e.target.closest('[data-gestao-filter]');
    if (!pill) return;
    gestaoState.filter = pill.dataset.gestaoFilter || 'all';
    document.querySelectorAll('[data-gestao-filter]').forEach((el) => {
      el.classList.toggle('is-active', el === pill);
    });
    renderGestaoPlayers();
  });

  document.getElementById('gestao-players-list')?.addEventListener('click', async (e) => {
    const copyBtn = e.target.closest('[data-copy-user-id]');
    if (!copyBtn) return;
    const uid = copyBtn.dataset.copyUserId;
    if (!uid) return;
    try {
      await navigator.clipboard.writeText(uid);
      showToast(`ID ${uid} copiado.`);
    } catch {
      showToast(`ID do usuário: ${uid}`);
    }
  });

  window.initSystemsAtlas?.();

  document.getElementById('playable-houses-grid')?.addEventListener('click', (e) => {
    const card = e.target.closest('[data-open-house]');
    if (!card) return;
    openPlayableHouseDetail(card.getAttribute('data-open-house'));
  });
}

initLandingTabs();
bootstrap();
