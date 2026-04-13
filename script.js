const appData = window.CONTRACTS_DATA;
const state = {
  activeSectionId: appData.sections[0]?.id,
  search: '',
  sort: 'avg_desc',
  showUnidentified: false,
  selectedPersonName: null,
};

const summaryGrid = document.getElementById('summaryGrid');
const heroSubtitle = document.getElementById('heroSubtitle');
const heroMeta = document.getElementById('heroMeta');
const sectionTabs = document.getElementById('sectionTabs');
const sectionOverview = document.getElementById('sectionOverview');
const peopleTableBody = document.getElementById('peopleTableBody');
const detailsPanel = document.getElementById('detailsPanel');
const peopleCountLabel = document.getElementById('peopleCountLabel');
const unidentifiedSection = document.getElementById('unidentifiedSection');
const searchInput = document.getElementById('searchInput');
const sortSelect = document.getElementById('sortSelect');
const showUnidentified = document.getElementById('showUnidentified');

function scoreClass(avg) {
  if (avg >= 4.5) return 'score-badge';
  if (avg >= 3.5) return 'score-badge mid';
  return 'score-badge low';
}

function confidenceClass(conf) {
  return `confidence-pill ${conf || 'medium'}`;
}

function metricCard(label, value, sub) {
  return `
    <article class="metric-card">
      <div class="label">${label}</div>
      <div class="value">${value}</div>
      <div class="sub">${sub}</div>
    </article>
  `;
}

function renderHeader() {
  heroSubtitle.textContent = appData.subtitle;
  heroMeta.innerHTML = `
    <span>تمت المعالجة: ${appData.generatedAt}</span>
    <span>عدد الملفات: ${appData.summary.sectionsCount}</span>
    <span>السجلات الخام: ${appData.summary.rawRecordsCount}</span>
    <span>المتوسط العام: ${appData.summary.overallAverage} / 5</span>
  `;

  summaryGrid.innerHTML = [
    metricCard('متوسط عام', `${appData.summary.overallAverage} / 5`, 'متوسط موزون على كل السجلات المعرّفة'),
    metricCard('الأشخاص المعرّفون', appData.summary.identifiedPeopleCount, 'أسماء ظهرت بوضوح داخل ملفات المصدر'),
    metricCard('السجلات المعرّفة', appData.summary.identifiedRecordsCount, 'السجلات التي أمكن ربطها باسم واضح'),
    metricCard('الملفات المعالجة', appData.summary.sectionsCount, 'كل ملفات التقييم المرسلة'),
    metricCard('السجلات الخام', appData.summary.rawRecordsCount, 'إجمالي الصفوف غير الفارغة في الملفات'),
  ].join('');
}

function getActiveSection() {
  return appData.sections.find(section => section.id === state.activeSectionId) || appData.sections[0];
}

function filteredPeople(section) {
  const q = state.search.trim().toLowerCase();
  let people = [...section.people];
  if (q) {
    people = people.filter(person => {
      const haystack = [
        person.name,
        ...(person.evaluators || []).map(e => e.name),
        ...(person.records || []).flatMap(r => [r.program || '', r.university || '', ...(r.notes || [])])
      ].join(' ').toLowerCase();
      return haystack.includes(q);
    });
  }
  switch (state.sort) {
    case 'avg_asc':
      people.sort((a, b) => a.average - b.average || a.name.localeCompare(b.name, 'ar'));
      break;
    case 'name_asc':
      people.sort((a, b) => a.name.localeCompare(b.name, 'ar'));
      break;
    case 'evals_desc':
      people.sort((a, b) => b.evaluationsCount - a.evaluationsCount || b.average - a.average);
      break;
    default:
      people.sort((a, b) => b.average - a.average || b.evaluationsCount - a.evaluationsCount || a.name.localeCompare(b.name, 'ar'));
  }
  return people;
}

function renderTabs() {
  sectionTabs.innerHTML = appData.sections.map(section => `
    <button class="tab-btn ${section.id === state.activeSectionId ? 'active' : ''}" data-id="${section.id}">
      ${section.title}
    </button>
  `).join('');
  [...sectionTabs.querySelectorAll('.tab-btn')].forEach(btn => {
    btn.addEventListener('click', () => {
      state.activeSectionId = btn.dataset.id;
      state.selectedPersonName = null;
      renderAll();
    });
  });
}

function renderSectionOverview(section, people) {
  const top = people[0];
  sectionOverview.innerHTML = `
    <div class="section-head">
      <div>
        <h2>${section.title}</h2>
        <p>${section.description}</p>
      </div>
      <div class="badge-pill">الأسئلة المحسوبة: ${section.ratingQuestionCount}</div>
    </div>
    <div class="section-overview__grid">
      <div class="stat-mini">
        <div class="mini-label">متوسط القسم</div>
        <div class="mini-value">${section.averageIdentified} / 5</div>
      </div>
      <div class="stat-mini">
        <div class="mini-label">الأشخاص المعرّفون</div>
        <div class="mini-value">${section.identifiedPeopleCount}</div>
      </div>
      <div class="stat-mini">
        <div class="mini-label">السجلات المعرّفة</div>
        <div class="mini-value">${section.recordsIdentified}</div>
      </div>
      <div class="stat-mini">
        <div class="mini-label">السجلات غير المكتملة</div>
        <div class="mini-value">${section.recordsUnidentified}</div>
      </div>
    </div>
    ${top ? `
      <div class="detail-block">
        <h4>أعلى متوسط حاليًا</h4>
        <div class="warning-card">
          <div class="warning-card__top">
            <div>
              <strong>${top.name}</strong>
              <p>${top.role} — ${top.evaluationsCount} تقييم</p>
            </div>
            <span class="${scoreClass(top.average)}">${top.average} / 5</span>
          </div>
          <div class="progress-bar"><span style="width:${top.percentage}%"></span></div>
        </div>
      </div>` : ''}
    <div class="footer-note">الملف: ${section.fileName}</div>
  `;
}

function renderPeopleTable(section, people) {
  peopleCountLabel.textContent = `إجمالي المعروض الآن: ${people.length} اسم`;
  if (!people.length) {
    peopleTableBody.innerHTML = `<tr><td colspan="6">لا توجد نتائج مطابقة للبحث الحالي.</td></tr>`;
    return;
  }

  peopleTableBody.innerHTML = people.map(person => `
    <tr>
      <td>
        <strong>${person.name}</strong>
        <div class="footer-note">${person.role}</div>
      </td>
      <td><span class="${scoreClass(person.average)}">${person.average}</span></td>
      <td>${person.percentage}%</td>
      <td>${person.evaluationsCount}</td>
      <td>${person.evaluatorsCount}</td>
      <td><button class="link-btn" data-person="${person.name.replace(/"/g, '&quot;')}">عرض التفاصيل</button></td>
    </tr>
  `).join('');

  [...peopleTableBody.querySelectorAll('button[data-person]')].forEach(btn => {
    btn.addEventListener('click', () => {
      state.selectedPersonName = btn.dataset.person;
      renderDetails(section, people.find(p => p.name === state.selectedPersonName));
    });
  });

  const selected = people.find(p => p.name === state.selectedPersonName) || people[0];
  state.selectedPersonName = selected?.name || null;
  renderDetails(section, selected);
}

function renderDetails(section, person) {
  if (!person) {
    detailsPanel.innerHTML = `<div class="empty-state"><h3>لا توجد بيانات</h3><p>لا يوجد شخص محدد في العرض الحالي.</p></div>`;
    return;
  }

  detailsPanel.innerHTML = `
    <div class="person-title">
      <div>
        <h3>${person.name}</h3>
        <p>${section.title}</p>
      </div>
      <span class="${scoreClass(person.average)}">${person.average} / 5</span>
    </div>

    <div class="inline-metrics">
      <span class="chip">عدد التقييمات: ${person.evaluationsCount}</span>
      <span class="chip">عدد المقيمين: ${person.evaluatorsCount}</span>
      <span class="chip">إجمالي النقاط المحتسبة: ${person.scoreCount}</span>
      <span class="chip">النسبة: ${person.percentage}%</span>
    </div>

    <div class="detail-block">
      <h4>المقيّمون</h4>
      <div class="evaluator-list">
        ${person.evaluators.map(ev => `
          <div class="evaluator-card">
            <strong>${ev.name}</strong>
            <div class="meta-line">
              <span>عدد التقييمات: ${ev.count}</span>
              <span>متوسط هذا المقيم: ${ev.average} / 5</span>
            </div>
          </div>
        `).join('')}
      </div>
    </div>

    <div class="detail-block">
      <h4>سجلات التقييم</h4>
      <div class="record-list">
        ${person.records.map(record => `
          <article class="record-card">
            <div class="record-card__top">
              <div>
                <strong>${record.evaluator || 'غير محدد'}</strong>
                <p>صف المصدر: ${record.sourceRow}</p>
              </div>
              <span class="${scoreClass(record.average)}">${record.average} / 5</span>
            </div>
            <div class="meta-line">
              ${record.program ? `<span>البرنامج: ${record.program}</span>` : ''}
              ${record.university ? `<span>الجامعة: ${record.university}</span>` : ''}
              <span>عدد الأسئلة المحتسبة: ${record.scoreCount}</span>
              ${record.recommendation ? `<span>التوصية: ${record.recommendation}</span>` : ''}
            </div>
            ${record.notes?.length ? `<ul class="notes-list">${record.notes.map(note => `<li>${note}</li>`).join('')}</ul>` : ''}
          </article>
        `).join('')}
      </div>
    </div>
  `;
}

function renderUnidentified(section) {
  if (!state.showUnidentified || !section.unidentifiedRecords?.length) {
    unidentifiedSection.hidden = true;
    unidentifiedSection.innerHTML = '';
    return;
  }
  unidentifiedSection.hidden = false;
  unidentifiedSection.innerHTML = `
    <div class="section-head">
      <div>
        <h2>السجلات غير المكتملة أو غير المربوطة باسم واضح</h2>
        <p>هذه السجلات تحتوي درجات فعلية، لكن اسم الشخص المقَيَّم غير ظاهر بشكل واضح داخل الملف المصدر أو لا يمكن ربطه بثقة كاملة.</p>
      </div>
      <div class="badge-pill">عددها: ${section.unidentifiedRecords.length}</div>
    </div>
    <div class="unidentified-grid">
      ${section.unidentifiedRecords.map(record => `
        <article class="warning-card">
          <div class="warning-card__top">
            <div>
              <strong>${record.subject || 'اسم غير ظاهر'}</strong>
              <p>صف المصدر: ${record.sourceRow}</p>
            </div>
            <span class="${scoreClass(record.average)}">${record.average} / 5</span>
          </div>
          <div class="meta-line">
            <span>المقيّم: ${record.evaluator || 'غير ظاهر'}</span>
            ${record.program ? `<span>البرنامج/المرجع: ${record.program}</span>` : ''}
            ${record.university ? `<span>الجامعة: ${record.university}</span>` : ''}
            <span>عدد الأسئلة المحتسبة: ${record.scoreCount}</span>
          </div>
          ${record.consultantMatch ? `
            <div class="detail-block">
              <h4>محاولة ربط ذكية</h4>
              <span class="${confidenceClass(record.consultantMatch.confidence)}">${record.consultantMatch.confidence === 'high' ? 'ثقة عالية' : record.consultantMatch.confidence === 'ambiguous' ? 'مطابقة ملتبسة' : 'ثقة متوسطة'}</span>
              ${record.consultantMatch.matched_name ? `<p>أقرب اسم مرجح: <strong>${record.consultantMatch.matched_name}</strong></p>` : ''}
              <div class="candidate-list">
                ${(record.consultantMatch.candidates || []).map(c => `
                  <div class="evaluator-card">
                    <strong>${c.name}</strong>
                    <div class="meta-line">
                      <span>درجة المطابقة: ${c.score}</span>
                      ${c.university ? `<span>${c.university}</span>` : ''}
                      ${c.program ? `<span>${c.program}</span>` : ''}
                    </div>
                  </div>`).join('')}
              </div>
            </div>
          ` : ''}
          ${record.notes?.length ? `<ul class="notes-list">${record.notes.map(note => `<li>${note}</li>`).join('')}</ul>` : ''}
        </article>
      `).join('')}
    </div>
  `;
}

function renderAll() {
  renderTabs();
  const section = getActiveSection();
  const people = filteredPeople(section);
  renderSectionOverview(section, people);
  renderPeopleTable(section, people);
  renderUnidentified(section);
}

searchInput.addEventListener('input', e => {
  state.search = e.target.value;
  renderAll();
});

sortSelect.addEventListener('change', e => {
  state.sort = e.target.value;
  renderAll();
});

showUnidentified.addEventListener('change', e => {
  state.showUnidentified = e.target.checked;
  renderAll();
});

renderHeader();
renderAll();
