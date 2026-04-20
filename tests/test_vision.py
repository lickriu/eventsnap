import unittest
from unittest.mock import patch

from google.auth.credentials import AnonymousCredentials
from google.cloud import vision

from server.scan import google_text


class VisionTest(unittest.TestCase):
    def test_text_detection(self):
        # Keep the SDK's request building, but stop at the network boundary.
        client = vision.ImageAnnotatorClient(credentials=AnonymousCredentials())
        result = vision.AnnotateImageResponse(
            text_annotations=[
                vision.EntityAnnotation(description="Night Market"),
                vision.EntityAnnotation(description="Night"),
            ]
        )
        reply = vision.BatchAnnotateImagesResponse(responses=[result])
        with patch.object(vision, "ImageAnnotatorClient", return_value=client), \
                patch.object(client, "batch_annotate_images", return_value=reply) as batch:
            self.assertEqual(google_text(b"photo"), "Night Market")
            request = vision.AnnotateImageRequest(batch.call_args.kwargs["requests"][0])
            self.assertEqual(request.image.content, b"photo")
            self.assertEqual(request.features[0].type_, vision.Feature.Type.TEXT_DETECTION)
