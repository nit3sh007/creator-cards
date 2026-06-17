const validator = require('@app-core/validator');
const { throwAppError, ERROR_CODE } = require('@app-core/errors');
const { randomBytes } = require('@app-core/randomness');
const { CreatorCardMessages } = require('@app/messages');
const CreatorCard = require('@app/repository/creator-card');
const serializeCreatorCard = require('./serialize-creator-card');

const spec = `root {
  title string<trim|lengthBetween:3,100>
  description? string<trim|maxLength:500>
  slug? string<trim|lengthBetween:5,50>
  creator_reference string<length:20>
  links[]? {
    title string<trim|lengthBetween:1,100>
    url string<trim|maxLength:200>
  }
  service_rates? {
    currency string(NGN|USD|GBP|GHS)
    rates[] {
      name string<trim|lengthBetween:3,100>
      description? string<trim|maxLength:250>
      amount number<min:1>
    }
  }
  status string(draft|published)
  access_type? string(public|private)
  access_code? string<length:6>
}`;

const parsedSpec = validator.parse(spec);

// covers letters (either case), digits, hyphen, underscore - what the slug field allows
function isSlugChar(ch) {
  return (
    (ch >= 'a' && ch <= 'z') ||
    (ch >= 'A' && ch <= 'Z') ||
    (ch >= '0' && ch <= '9') ||
    ch === '-' ||
    ch === '_'
  );
}

function isAlphanumeric(ch) {
  return (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || (ch >= '0' && ch <= '9');
}

function hasOnlyChars(value, predicate) {
  for (const ch of value) {
    if (!predicate(ch)) return false;
  }
  return true;
}

// title -> slug per the spec's 3 steps, suffix/uniqueness handled by the caller
function slugify(title) {
  const lowered = title.toLowerCase();
  let out = '';
  for (const ch of lowered) {
    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') out += '-';
    else if (isSlugChar(ch)) out += ch;
  }
  return out;
}

async function resolveSlug(title) {
  const base = slugify(title);

  if (base.length >= 5) {
    const existing = await CreatorCard.findOne({ query: { slug: base } });
    if (!existing) return base;
  }

  let candidate;
  let exists = true;
  while (exists) {
    candidate = `${base || 'card'}-${randomBytes(6)}`;
    // eslint-disable-next-line no-await-in-loop
    exists = await CreatorCard.findOne({ query: { slug: candidate } });
  }
  return candidate;
}

async function createCreatorCard(serviceData, options = {}) {
  let response;
  const data = validator.validate(serviceData, parsedSpec);

  data.access_type = data.access_type || 'public';

  if (data.access_type === 'private') {
    if (!data.access_code) {
      throwAppError(CreatorCardMessages.ACCESS_CODE_REQUIRED, 'AC01');
    }
    if (!hasOnlyChars(data.access_code, isAlphanumeric)) {
      throwAppError(CreatorCardMessages.INVALID_ACCESS_CODE_CHARS, ERROR_CODE.VALIDATIONERR);
    }
  } else if (data.access_code) {
    throwAppError(CreatorCardMessages.ACCESS_CODE_NOT_ALLOWED, 'AC05');
  }

  (data.links || []).forEach((link) => {
    if (!link.url.startsWith('http://') && !link.url.startsWith('https://')) {
      throwAppError(CreatorCardMessages.INVALID_URL, ERROR_CODE.VALIDATIONERR);
    }
  });

  if (data.service_rates) {
    data.service_rates.rates.forEach((rate) => {
      if (!Number.isInteger(rate.amount)) {
        throwAppError(CreatorCardMessages.INVALID_AMOUNT, ERROR_CODE.VALIDATIONERR);
      }
    });
  }

  if (data.slug) {
    if (!hasOnlyChars(data.slug, isSlugChar)) {
      throwAppError(CreatorCardMessages.INVALID_SLUG_CHARS, ERROR_CODE.VALIDATIONERR);
    }
    const existing = await CreatorCard.findOne({ query: { slug: data.slug } });
    if (existing) {
      throwAppError(CreatorCardMessages.SLUG_TAKEN, 'SL02');
    }
  } else {
    data.slug = await resolveSlug(data.title);
  }

  data.access_code = data.access_code || null;

  const card = await CreatorCard.create(data, options);

  response = serializeCreatorCard(card, { includeAccessCode: true });

  return response;
}

module.exports = createCreatorCard;
