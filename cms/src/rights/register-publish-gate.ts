import type { Core } from '@strapi/strapi';
import { errors } from '@strapi/utils';

import {
  applyCloudinaryAccessWindow,
  readCloudinaryRightsAsset,
} from './cloudinary-assets';
import {
  isPublishOperation,
  MediaRightsGateError,
  runMediaRightsGate,
  type RightsManagedArticle,
} from './media-rights-gate';

const ARTICLE_UID = 'api::article.article' as const;

function readDocumentId(params: Record<string, unknown>): string {
  if (typeof params.documentId !== 'string' || params.documentId.length === 0) {
    throw new errors.ApplicationError(
      'Save the article as a draft before publishing so its media rights can be checked.',
      { code: 'DRAFT_REQUIRED_FOR_RIGHTS_CHECK' },
    );
  }
  return params.documentId;
}

function toApplicationError(error: unknown): never {
  if (error instanceof MediaRightsGateError) {
    throw new errors.ApplicationError(error.message, {
      code: error.code,
      policy: error.audit?.result,
      assetId: error.audit?.assetId,
    });
  }

  throw new errors.ApplicationError(
    'Publishing is blocked because media rights could not be verified.',
    { code: 'MEDIA_RIGHTS_CHECK_UNAVAILABLE' },
  );
}

export function registerArticlePublishGate(strapi: Core.Strapi) {
  strapi.documents.use(async (context, next) => {
    if (
      context.uid !== ARTICLE_UID ||
      !isPublishOperation(context.action, context.params as Record<string, unknown>)
    ) {
      return next();
    }

    try {
      const documentId = readDocumentId(context.params as Record<string, unknown>);
      const article = (await strapi.documents(ARTICLE_UID).findOne({
        documentId,
        status: 'draft',
        populate: { hero: true },
      })) as RightsManagedArticle | null;

      if (!article) {
        throw new MediaRightsGateError(
          'The draft article could not be found.',
          'ARTICLE_DRAFT_NOT_FOUND',
        );
      }

      const audit = await runMediaRightsGate({
        article,
        readAsset: readCloudinaryRightsAsset,
        applyAccessWindow: applyCloudinaryAccessWindow,
      });

      strapi.log.info(
        `[media-rights] allow document=${documentId} asset=${audit.assetId} policy=${audit.result.policyVersion}`,
      );
      return next();
    } catch (error) {
      return toApplicationError(error);
    }
  });
}
