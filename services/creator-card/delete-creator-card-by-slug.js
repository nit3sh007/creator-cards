const validator = require('@app-core/validator');
const { throwAppError } = require('@app-core/errors');
const { CreatorCardMessages } = require('@app/messages');
const CreatorCard = require('@app/repository/creator-card');
const serializeCreatorCard = require('./serialize-creator-card');

const spec = `root {
  creator_reference string<length:20>
}`;

const parsedSpec = validator.parse(spec);

async function deleteCreatorCardBySlug(serviceData) {
  let response;
  validator.validate(serviceData, parsedSpec);

  const card = await CreatorCard.findOne({ query: { slug: serviceData.slug } });

  if (!card) {
    throwAppError(CreatorCardMessages.CARD_NOT_FOUND, 'NF01');
  }

  await CreatorCard.deleteOne({ query: { slug: serviceData.slug } });

  // deleteOne mangles the unique slug under the hood to free it up for reuse,
  // so build the response off the doc we already had instead of re-fetching
  card.deleted = Date.now();

  response = serializeCreatorCard(card, { includeAccessCode: true });

  return response;
}

module.exports = deleteCreatorCardBySlug;
