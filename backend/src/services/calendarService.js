const eventRepository = require('../repositories/eventRepository');
const feedRepository = require('../repositories/feedRepository');
const AppError = require('../utils/AppError');
const { kstDateString } = require('../utils/date');

async function getMonth(userId, month) {
  const target = month || kstDateString().slice(0, 7);

  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(target)) {
    throw new AppError(400, 'month 는 YYYY-MM 형식이어야 합니다.');
  }

  const [year, mon] = target.split('-').map(Number);
  const from = `${target}-01`;
  const lastDay = new Date(Date.UTC(year, mon, 0)).getUTCDate();
  const to = `${target}-${String(lastDay).padStart(2, '0')}`;

  const [events, disclosures] = await Promise.all([
    eventRepository.findInRange(from, to),
    feedRepository.findDisclosuresForUserInRange(userId, from, to),
  ]);

  return { month: target, events, disclosures };
}

async function getUpcoming(limit = 5) {
  return eventRepository.findUpcoming(kstDateString(), limit);
}

module.exports = { getMonth, getUpcoming };
