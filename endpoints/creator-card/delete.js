const { createHandler } = require('@app-core/server');
const deleteCreatorCardBySlug = require('@app/services/creator-card/delete-creator-card-by-slug');

module.exports = createHandler({
  path: '/creator-cards/:slug',
  method: 'delete',
  middlewares: [],
  async handler(rc, helpers) {
    const payload = {
      slug: rc.params.slug,
      creator_reference: rc.body.creator_reference,
    };

    const card = await deleteCreatorCardBySlug(payload);

    return {
      status: helpers.http_statuses.HTTP_200_OK,
      message: 'Creator Card Deleted Successfully.',
      data: card,
    };
  },
});
