// single place this mapping happens so create/get/delete can't drift from each other
function serializeCreatorCard(doc, { includeAccessCode }) {
  const { _id, access_code, deleted, ...rest } = doc;

  const card = { id: _id, ...rest, deleted: deleted || null };

  if (includeAccessCode) {
    card.access_code = access_code ?? null;
  }

  return card;
}

module.exports = serializeCreatorCard;
