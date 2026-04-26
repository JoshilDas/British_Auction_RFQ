from rest_framework.views import exception_handler
from core.response import api_response


def custom_exception_handler(exc, context):
    response = exception_handler(exc, context)
    if response is not None:
        detail = response.data.get('detail', str(response.data))
        response.data = api_response(success=False, message=str(detail))
    return response
