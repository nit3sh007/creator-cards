const { throwAppError } = require('@app-core/errors');
const { CreatorCardMessages } = require('@app/messages');
const CreatorCard = require('@app/repository/creator-card');
const serializeCreatorCard = require('./serialize-creator-card');

async function getCreatorCardBySlug(serviceData) {
  let response;
  const { slug, access_code } = serviceData;

  const card = await CreatorCard.findOne({ query: { slug } });

  if (!card) {
    throwAppError(CreatorCardMessages.CARD_NOT_FOUND, 'NF01');
  }
  if (card.status === 'draft') {
    throwAppError(CreatorCardMessages.CARD_NOT_FOUND, 'NF02');
  }
  if (card.access_type === 'private') {
    if (!access_code) {
      throwAppError(CreatorCardMessages.ACCESS_CODE_NEEDED, 'AC03');
    }
    if (access_code !== card.access_code) {
      throwAppError(CreatorCardMessages.INVALID_ACCESS_CODE, 'AC04');
    }
  }

  response = serializeCreatorCard(card, { includeAccessCode: false });

  return response;
}

module.exports = getCreatorCardBySlug;
