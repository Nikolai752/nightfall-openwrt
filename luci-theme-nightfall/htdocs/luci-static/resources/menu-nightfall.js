'use strict';
'require baseclass';
'require ui';

return baseclass.extend({
	__init__() {
		ui.menu.load().then((tree) => this.render(tree));
	},

	render(tree) {
		let node = tree;
		let url = '';

		this.renderModeMenu(tree);
		this.renderCrumb(tree);
		this.bindSearch();

		if (L.env.dispatchpath.length >= 3) {
			for (var i = 0; i < 3 && node; i++) {
				node = node.children[L.env.dispatchpath[i]];
				url = url + (url ? '/' : '') + L.env.dispatchpath[i];
			}

			if (node)
				this.renderTabMenu(node, url);
		}
	},

	renderTabMenu(tree, url, level) {
		const container = document.querySelector('#tabmenu');
		const ul = E('ul', { 'class': 'tabs' });
		const children = ui.menu.getChildren(tree);
		let activeNode = null;

		children.forEach(child => {
			const isActive = (L.env.dispatchpath[3 + (level || 0)] == child.name);
			const activeClass = isActive ? ' active' : '';
			const className = 'tabmenu-item-%s %s'.format(child.name, activeClass);

			ul.appendChild(E('li', { 'class': className }, [
				E('a', { 'href': L.url(url, child.name) }, [ _(child.title) ] )]));

			if (isActive)
				activeNode = child;
		});

		if (ul.children.length == 0)
			return E([]);

		container.appendChild(ul);
		container.style.display = '';

		if (activeNode)
			this.renderTabMenu(activeNode, url + '/' + activeNode.name, (level || 0) + 1);

		return ul;
	},

	renderMainMenu(tree, url, level) {
		const ul = level ? E('ul', { 'class': 'dropdown-menu' }) : document.querySelector('#topmenu');
		const children = ui.menu.getChildren(tree);
		const dp = L.env.dispatchpath || [];

		if (children.length == 0 || level > 1)
			return E([]);

		children.forEach(child => {
			const submenu = this.renderMainMenu(child, url + '/' + child.name, (level || 0) + 1);
			const hasSub = !!submenu.firstElementChild;
			const isActive = level ? (dp[2] === child.name && url.split('/')[1] === dp[1]) : (dp[1] === child.name);
			const classes = [];

			if (!level && hasSub) classes.push('dropdown');
			if (isActive) classes.push('active');
			if (!level && hasSub && isActive) classes.push('open');

			const link = E('a', {
				'class': (!level && hasSub) ? 'menu' : '',
				'href': hasSub ? '#' : L.url(url, child.name)
			}, [ _(child.title) ]);
			if (!level) link.setAttribute('title', _(child.title));

			const attrs = { 'class': classes.join(' ') };
			if (!level) attrs['data-name'] = child.name;

			const li = E('li', attrs, [ link, submenu ]);

			/* Развёрнутое меню на компьютере как в Proton: раздел открывается при наведении, клик закрепляет его,
			   повторный клик закрывает. В свёрнутом виде (значки) всплывающее меню рисует CSS, здесь ничего не делаем. */
			if (!level && hasSub) {
				const hoverMode = () => document.documentElement.getAttribute('data-nf-nav-open') === 'hover' && document.documentElement.getAttribute('data-nf-nav') !== 'mini' &&
					window.matchMedia('(hover: hover) and (min-width: 900px)').matches && !document.getElementById('nf-find')?.value.trim();
				let tin = 0, tout = 0;

				link.setAttribute('aria-haspopup', 'true');
				link.setAttribute('aria-expanded', String(li.classList.contains('open')));

				/* В один момент раскрыт только один раздел верхнего уровня. */
				const closePeers = () => {
					Array.from(li.parentElement.children).forEach(peer => {
						if (peer === li || !peer.classList.contains('dropdown')) return;
						peer.classList.remove('open');
						delete peer.dataset.hov;
						const peerLink = peer.querySelector(':scope > a.menu');
						if (peerLink) peerLink.setAttribute('aria-expanded', 'false');
					});
				};
				const openFromHover = () => {
					if (!hoverMode()) return;
					closePeers();
					li.classList.add('open');
					li.dataset.hov = '1';
					link.setAttribute('aria-expanded', 'true');
				};

				li.addEventListener('mouseenter', () => {
					window.clearTimeout(tout);
					if (!hoverMode() || li.classList.contains('open')) return;
					tin = window.setTimeout(openFromHover, 120);
				});
				li.addEventListener('mouseleave', () => {
					window.clearTimeout(tin);
					if (!hoverMode() || li.dataset.hov !== '1') return;
					tout = window.setTimeout(() => {
						if (li.dataset.hov === '1' && hoverMode()) {
							li.classList.remove('open');
							delete li.dataset.hov;
							link.setAttribute('aria-expanded', 'false');
						}
					}, 220);
				});
				link.addEventListener('click', ev => {
					ev.preventDefault();
					window.clearTimeout(tin);
					if (hoverMode() && li.dataset.hov === '1') {
						delete li.dataset.hov;   /* открыто наведением: клик закрепляет раздел */
						return;
					}
					if (li.classList.contains('open')) {
						li.classList.remove('open');
						delete li.dataset.hov;
						link.setAttribute('aria-expanded', 'false');
					}
					else {
						closePeers();
						li.classList.add('open');
						delete li.dataset.hov;
						link.setAttribute('aria-expanded', 'true');
					}
				});
			}

			ul.appendChild(li);
		});

		ul.style.display = '';

		return ul;
	},

	bindSearch() {
		const input = document.querySelector('#nf-find');
		const menu = document.querySelector('#topmenu');

		if (!input || !menu || document.getElementById('nf-search-panel'))
			return;

		/* ui.menu.getChildren() has already applied the LuCI permissions.
		 * Search only rendered, navigable pages, never invent a URL or include logout. */
		const groups = Array.from(menu.children).filter(li => !li.hidden).map(li => {
			const head = li.querySelector(':scope > a');
			const children = Array.from(li.querySelectorAll(':scope > ul > li')).filter(s => !s.hidden);
			const record = (a, row) => {
				const href = a && a.getAttribute('href');
				if (!href || href === '#' || li.dataset.name === 'logout' || a.hidden || a.getAttribute('aria-disabled') === 'true')
					return null;
				try {
					if (new URL(href, location.href).origin !== location.origin) return null;
				} catch (_) { return null; }
				return { href, title: a.textContent.trim(), category: row === li ? '' : head.textContent.trim(), row, li, a };
			};
			const records = children.length ? children.map(row => record(row.querySelector(':scope > a'), row)).filter(Boolean) : [record(head, li)].filter(Boolean);
			return { li, head, children, records };
		}).filter(g => g.head);
		const records = groups.flatMap(g => g.records);
		document.dispatchEvent(new CustomEvent('nf-authorized-menu',{detail:records}));
		const normalized = value => String(value).normalize('NFC').toLocaleLowerCase().trim();
		const match = query => {
			const terms = normalized(query).split(/\s+/).filter(Boolean);
			return records.filter(r => terms.every(t => normalized(r.title + ' ' + r.category).includes(t)));
		};

		const none = E('li', { 'class': 'nf-nores', hidden: '' }, [ _('Ничего не найдено') ]);
		menu.appendChild(none);

		let original = null, inlineHits = [], inlineIndex = -1;
		function clearInlineSelection() {
			groups.forEach(g => g.records.forEach(r => r.a.classList.remove('nf-search-current')));
			inlineIndex = -1;
		}
		function runInline() {
			const q = normalized(input.value);
			clearInlineSelection();
			if (!q) {
				if (original) {
					groups.forEach((g, i) => {
						g.li.hidden = original[i].hidden;
						g.children.forEach((s, j) => { s.hidden = original[i].children[j]; });
						g.li.classList.toggle('open', original[i].open);
						if (g.head.hasAttribute('aria-expanded')) g.head.setAttribute('aria-expanded', String(original[i].open));
					});
					original = null;
				}
				none.hidden = true;
				inlineHits = [];
				return;
			}
			if (!original) original = groups.map(g => ({ hidden: g.li.hidden, open: g.li.classList.contains('open'), children: g.children.map(s => s.hidden) }));
			inlineHits = match(q);
			const rows = new Set(inlineHits.map(r => r.row));
			groups.forEach(g => {
				const hit = g.records.some(r => rows.has(r.row));
				g.li.hidden = !hit;
				g.children.forEach(s => { s.hidden = !rows.has(s); });
				if (g.children.length) {
					g.li.classList.toggle('open', hit);
					g.head.setAttribute('aria-expanded', String(hit));
				}
			});
			none.hidden = inlineHits.length > 0;
		}

		const icon = path => {
			const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
			[['viewBox', '0 0 24 24'], ['fill', 'none'], ['stroke', 'currentColor'], ['stroke-width', '1.8'], ['stroke-linecap', 'round'], ['stroke-linejoin', 'round'], ['aria-hidden', 'true'], ['focusable', 'false']].forEach(([k, v]) => svg.setAttribute(k, v));
			const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', path); svg.appendChild(p);
			return svg;
		};
		const magnifier = () => icon('M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0ZM15.2 15.2 20 20');
		const xmark = () => icon('m6 6 12 12M18 6 6 18');
		const trigger = E('button', { type: 'button', 'class': 'nf-search-trigger', 'aria-label': _('Найти страницу'), title: _('Найти страницу'), 'aria-haspopup': 'dialog', 'aria-expanded': 'false', 'aria-controls': 'nf-search-panel' }, [ magnifier() ]);
		menu.parentNode.insertBefore(trigger, menu);
		const closeButton = E('button', { type: 'button', 'class': 'nf-search-close', 'aria-label': _('Закрыть'), title: _('Закрыть') }, [ xmark() ]);
		const clear = E('button', { type: 'button', 'class': 'nf-search-clear', 'aria-label': _('Очистить'), title: _('Очистить') }, [ xmark() ]);
		const query = E('input', { type: 'search', id: 'nf-search-query', role: 'combobox', 'aria-label': _('Найти страницу'), 'aria-autocomplete': 'list', 'aria-controls': 'nf-search-results', 'aria-expanded': 'false', placeholder: _('Например, монитор'), autocomplete: 'off' });
		const count = E('div', { 'class': 'nf-search-count', 'aria-live': 'polite' });
		const results = E('div', { id: 'nf-search-results', role: 'listbox', 'aria-label': _('Найти страницу') });
		const panel = E('section', { id: 'nf-search-panel', 'class': 'nf-search-panel', role: 'dialog', 'aria-labelledby': 'nf-search-title', hidden: '' }, [
			E('div', { 'class': 'nf-search-heading' }, [ E('span', { 'class': 'nf-search-kicker' }, [ _('Навигация') ]), closeButton ]),
			E('h2', { id: 'nf-search-title' }, [ _('Найти страницу') ]),
			E('div', { 'class': 'nf-search-field' }, [ magnifier(), query, clear ]),
			count, results,
			E('div', { 'class': 'nf-search-keys', 'aria-hidden': 'true' }, [
				E('span', {}, [ '↑ ↓ ', _('Выбор') ]), E('span', {}, [ '↵ ', _('Открыть') ]), E('span', {}, [ 'Esc ', _('Закрыть') ])
			])
		]);
		document.body.appendChild(panel);
		/* During a WebKit viewport change, a retained MediaQueryList may expose
		 * the previous width until its change event; a new query uses current CSS. */
		const mode = () => window.matchMedia('(max-width: 899px)').matches ? 'mobile' : document.documentElement.dataset.nfNav === 'mini' ? 'mini' : 'full';
		const burger = () => document.querySelector('header .nf-burger');
		const drawer = open => {
			document.body.classList.toggle('nf-nav-open', open);
			if (burger()) burger().setAttribute('aria-expanded', String(open));
		};
		const visible = el => el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
		const focus = el => {
			if (!visible(el)) return false;
			el.focus({ preventScroll: true });
			return document.activeElement === el;
		};
		const dialogOpen = () => document.body.classList.contains('modal-overlay-active') ||
			Array.from(document.querySelectorAll('.modal, .nf-dlg, .nf-pop.open, [role="dialog"]:not(#nf-search-panel)')).some(visible);
		let selection = [], index = -1, openedMode = null, previous = null, openedDrawer = false, composing = false;
		function highlight(scroll) {
			Array.from(results.querySelectorAll('.nf-search-option')).forEach((el, i) => {
				el.setAttribute('aria-selected', String(i === index));
				el.tabIndex = i === index ? 0 : -1;
			});
			const option = results.querySelector('#nf-search-result-' + index);
			if (option) {
				query.setAttribute('aria-activedescendant', option.id);
				if (scroll) option.scrollIntoView({ block: 'nearest' });
			} else query.removeAttribute('aria-activedescendant');
		}
		function renderResults() {
			const q = normalized(query.value);
			selection = q ? match(q) : records.slice(0, 6);
			index = selection.length ? 0 : -1;
			count.textContent = q ? _('Найдено: %d').format(selection.length) : _('Быстрый переход');
			clear.hidden = !query.value;
			results.replaceChildren();
			if (!selection.length) results.appendChild(E('div', { 'class': 'nf-search-empty' }, [
				E('strong', {}, [ _('Ничего не найдено') ]), E('small', {}, [ _('Попробуйте другой запрос') ])
			]));
			else selection.forEach((r, i) => {
				const content = [ E('strong', {}, [ r.title ]) ];
				if (r.category) content.push(E('small', {}, [ r.category ]));
				const a = E('a', { href: r.href, id: 'nf-search-result-' + i, 'class': 'nf-search-option', 'data-search-section': r.li.dataset.name || '', 'data-search-page':new URL(r.href, location.href).pathname.split('/').filter(Boolean).pop() || '', role: 'option', 'aria-selected': 'false', tabindex: '-1' }, [
					E('span', { 'class': 'nf-search-item-icon' }, [ icon('M7 17 17 7M7 7h10v10') ]),
					E('span', { 'class': 'nf-search-item-text' }, content),
					E('span', { 'class': 'nf-search-chevron' }, [ icon('m9 6 6 6-6 6') ])
				]);
				a.addEventListener('focus', () => { index = i; highlight(false); });
				results.appendChild(a);
			});
			highlight(false);
		}
		function close(returnFocus, restoreDrawer) {
			if (panel.hidden) return;
			const oldMode = openedMode, oldPrevious = previous, wasOpened = openedDrawer, current = mode();
			panel.hidden = true;
			trigger.setAttribute('aria-expanded', 'false');
			input.setAttribute('aria-expanded', 'false');
			query.setAttribute('aria-expanded', 'false');
			document.body.classList.remove('nf-search-open');
			openedMode = previous = null;
			openedDrawer = composing = false;
			if (restoreDrawer && oldMode === 'mobile' && (wasOpened || current !== oldMode)) drawer(false);
			if (returnFocus) {
				const fallback = current === 'mini' ? trigger : current === 'mobile' && !document.body.classList.contains('nf-nav-open') ? burger() : input;
				if (oldMode !== current || oldMode === 'mobile' && wasOpened && restoreDrawer || !focus(oldPrevious))
					focus(fallback);
			}
		}
		/* Resize and preference observers may not have run their next frame yet.
		 * Reconcile before processing a new action as well as from layout updates,
		 * otherwise that frame can close a freshly invoked shortcut. */
		function reconcile(returnFocus) {
			if (panel.hidden) return;
			if (openedMode !== mode()) close(returnFocus, true);
			else if (openedMode === 'mobile' && !document.body.classList.contains('nf-nav-open')) close(returnFocus, false);
		}
		function position() {
			reconcile(panel.contains(document.activeElement));
			if (panel.hidden) return;
			if (dialogOpen()) { close(false, true); return; }
			const vv = window.visualViewport;
			const vx = vv ? vv.offsetLeft : 0, vy = vv ? vv.offsetTop : 0;
			const vw = vv ? vv.width : window.innerWidth, vh = vv ? vv.height : window.innerHeight;
			const anchor = (openedMode === 'mini' ? trigger : input).getBoundingClientRect();
			const top = Math.max(vy + 10, Math.min(anchor.top - (openedMode === 'mini' ? 8 : 0), vy + vh - 140));
			const header = trigger.closest('header').getBoundingClientRect();
			const rtl = getComputedStyle(document.documentElement).direction === 'rtl';
			const side = rtl ? Math.min(anchor.left - 14, header.left - 12) - panel.offsetWidth : Math.max(anchor.right + 14, header.right + 12);
			const left = openedMode === 'mini' ? Math.min(side, vx + vw - panel.offsetWidth - 10) : vx + 12;
			panel.style.setProperty('--nf-search-top', top + 'px');
			panel.style.setProperty('--nf-search-left', Math.max(vx + 10, left) + 'px');
			panel.style.setProperty('--nf-search-width', Math.max(100, vw - 24) + 'px');
			panel.style.setProperty('--nf-search-height', Math.max(110, vy + vh - top - 12) + 'px');
		}
		function open(origin, value) {
			reconcile(false);
			if (mode() === 'full' || dialogOpen()) return;
			if (!panel.hidden) { query.focus({ preventScroll: true }); query.select(); return; }
			previous = origin;
			openedMode = mode();
			openedDrawer = openedMode === 'mobile' && !document.body.classList.contains('nf-nav-open');
			if (openedMode === 'mobile') drawer(true);
			input.value = ''; runInline();
			query.value = value || '';
			panel.hidden = false;
			document.body.classList.add('nf-search-open');
			trigger.setAttribute('aria-expanded', 'true');
			input.setAttribute('aria-expanded', 'true');
			query.setAttribute('aria-expanded', 'true');
			renderResults(); position(); query.focus({ preventScroll: true });
		}
		function selectOption() {
			const option = results.querySelector('#nf-search-result-' + index);
			if (option) option.click();
		}
		input.addEventListener('input', ev => {
			if (composing || ev.isComposing) return;
			if (mode() === 'mobile') open(input, input.value);
			else runInline();
		});
		input.addEventListener('compositionend', () => {
			if (mode() === 'mobile') open(input, input.value); else runInline();
		});
		input.addEventListener('click', () => { if (mode() === 'mobile') open(input, input.value); });
		input.addEventListener('keydown', ev => {
			if (ev.isComposing || ev.keyCode === 229) return;
			if (mode() !== 'full') {
				if (mode() === 'mobile' && ev.key === 'Enter') { ev.preventDefault(); open(input, input.value); }
				return;
			}
			if (ev.key === 'Escape') {
				input.value = ''; runInline(); input.blur(); ev.preventDefault();
			} else if (['ArrowDown', 'ArrowUp'].includes(ev.key) && inlineHits.length) {
				ev.preventDefault();
				const old = inlineIndex;
				clearInlineSelection();
				inlineIndex = old < 0 ? (ev.key === 'ArrowDown' ? 0 : inlineHits.length - 1) : (old + (ev.key === 'ArrowDown' ? 1 : -1) + inlineHits.length) % inlineHits.length;
				inlineHits[inlineIndex].a.classList.add('nf-search-current');
				inlineHits[inlineIndex].a.scrollIntoView({ block: 'nearest' });
			} else if (ev.key === 'Enter' && inlineHits.length) {
				ev.preventDefault();
				location.href = inlineHits[Math.max(0, inlineIndex)].href;
			}
		});
		trigger.addEventListener('click', () => {
			reconcile(false);
			if (panel.hidden) open(trigger); else close(true, true);
		});
		closeButton.addEventListener('click', () => close(true, true));
		clear.addEventListener('click', () => { query.value = ''; renderResults(); query.focus({ preventScroll: true }); });
		query.addEventListener('compositionstart', () => { composing = true; });
		query.addEventListener('compositionend', () => { composing = false; renderResults(); });
		query.addEventListener('input', ev => { if (!composing && !ev.isComposing) renderResults(); });
		panel.addEventListener('keydown', ev => {
			if (ev.isComposing || ev.keyCode === 229 || composing || ev.altKey || ev.metaKey || ev.ctrlKey) return;
			if (ev.target !== query && !ev.target.closest('.nf-search-option')) return;
			if (['ArrowDown', 'ArrowUp'].includes(ev.key) && selection.length) {
				ev.preventDefault(); index = (index + (ev.key === 'ArrowDown' ? 1 : -1) + selection.length) % selection.length;
				query.focus({ preventScroll: true }); highlight(true);
			} else if (ev.key === 'Enter' && ev.target === query) {
				ev.preventDefault(); selectOption();
			}
		});
		results.addEventListener('click', ev => {
			if (ev.target.closest('.nf-search-option')) close(false, true);
		});
		document.addEventListener('keydown', ev => {
			if (ev.defaultPrevented || ev.isComposing || ev.keyCode === 229 || composing) return;
			if (ev.key === 'Escape' && !panel.hidden) {
				ev.preventDefault(); ev.stopImmediatePropagation(); close(true, true); return;
			}
			const typing = ev.target && (ev.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName));
			if (typing && ev.target !== input && ev.target !== query) return;
			const hit = !ev.altKey && ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k' || !typing && ev.key === '/' && !ev.ctrlKey && !ev.metaKey);
			if (!hit || dialogOpen()) return;
			ev.preventDefault();
			reconcile(false);
			if (mode() === 'full') { input.focus(); input.select(); }
			else open(mode() === 'mini' ? trigger : document.body.classList.contains('nf-nav-open') ? input : burger());
		}, true);
		document.addEventListener('pointerdown', ev => {
			if (!panel.hidden && !panel.contains(ev.target) && !trigger.contains(ev.target) && ev.target !== input)
				close(false, false);
		}, true);
		document.addEventListener('focusin', ev => {
			if (!panel.hidden && !panel.contains(ev.target) && !trigger.contains(ev.target) && ev.target !== input)
				close(false, false);
		});
		let pending = false;
		function synchronize() {
			if (pending) return;
			pending = true;
			requestAnimationFrame(() => {
				pending = false;
				if (mode() !== 'full' && original) { input.value = ''; runInline(); }
				if (mode() === 'mobile') {
					input.setAttribute('aria-haspopup', 'dialog'); input.setAttribute('aria-controls', panel.id);
				} else {
					input.removeAttribute('aria-haspopup'); input.removeAttribute('aria-controls'); input.removeAttribute('aria-expanded');
				}
				position();
			});
		}
		window.addEventListener('resize', synchronize);
		const reposition = () => { if (!panel.hidden) synchronize(); };
		window.addEventListener('scroll', reposition, true);
		window.addEventListener('popstate', () => close(false, true));
		window.addEventListener('pagehide', () => close(false, true));
		if (window.visualViewport) {
			window.visualViewport.addEventListener('resize', synchronize);
			window.visualViewport.addEventListener('scroll', reposition);
		}
		new MutationObserver(synchronize).observe(document.documentElement, { attributes: true, attributeFilter: ['data-nf-nav', 'dir'] });
		new MutationObserver(synchronize).observe(document.body, { attributes: true, attributeFilter: ['class'] });
		synchronize();
	},

	renderCrumb(tree) {
		const box = document.querySelector('#nf-crumb');
		const dp = L.env.dispatchpath || [];
		let node = tree;

		if (!box)
			return;

		for (let i = 0; i < 3 && node; i++) {
			node = node.children ? node.children[dp[i]] : null;

			if (node && i > 0 && node.title)
				box.appendChild(E('span', {}, [ _(node.title) ]));
		}
	},

	renderModeMenu(tree) {
		const ul = document.querySelector('#modemenu');
		const children = ui.menu.getChildren(tree);

		children.forEach((child, index) => {
			const isActive = L.env.requestpath.length
				? child.name === L.env.requestpath[0]
				: index === 0;

			ul.appendChild(E('li', { 'class': isActive ? 'active' : '' }, [
				E('a', { 'href': L.url(child.name) }, [ _(child.title) ])
			]));

			if (isActive)
				this.renderMainMenu(child, child.name);
		});

		if (ul.children.length > 1)
			ul.style.display = '';
	}
});
