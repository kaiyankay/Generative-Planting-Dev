"""TEST HARNESS ONLY: a scripted stand-in for the provider. Fixture, not model output.

Nothing in the server can select this class: it is handed to make_server() in test code and nowhere else. Its
replies are written by hand in the tests, in the shape of a Messages API reply, and every text it carries
says that it is a fixture. It opens no socket and does not touch provider.VENDOR_REQUESTS.
"""
import copy

LABEL = "fixture, not model output"
FIXTURE_MODEL = "fixture-not-a-model"


class FakeTransport:
    def __init__(self, replies):
        self.replies = list(replies)   # dicts returned in order, or exceptions raised in order
        self.calls = []                # what the server handed over, for assertions

    def send(self, messages, tools, config):
        self.calls.append({"messages": copy.deepcopy(messages), "tools": copy.deepcopy(tools),
                           "model": config.model, "max_tokens": config.max_output_tokens})
        if not self.replies:
            raise AssertionError("the fixture script has no reply left: the server sent more requests than the test scripted")
        reply = self.replies.pop(0)
        if isinstance(reply, Exception):
            raise reply
        return copy.deepcopy(reply)


def _reply(content, stop_reason, **extra):
    out = {"id": "msg_fixture", "type": "message", "role": "assistant", "model": FIXTURE_MODEL, "content": content,
           "stop_reason": stop_reason, "usage": {"input_tokens": 0, "output_tokens": 0}}
    out.update(extra)
    return out


def tool_use_reply(calls, text=None):
    """calls: [(tool_use id, tool name, arguments)]"""
    content = [{"type": "text", "text": "[%s] %s" % (LABEL, text)}] if text else []
    content += [{"type": "tool_use", "id": i, "name": n, "input": a} for i, n, a in calls]
    return _reply(content, "tool_use")


def end_reply(text="done"):
    return _reply([{"type": "text", "text": "[%s] %s" % (LABEL, text)}], "end_turn")


def refusal_reply():
    return _reply([{"type": "text", "text": "[%s] partial text before a refusal" % LABEL}], "refusal",
                  stop_details={"type": "refusal", "category": "general_harms", "explanation": LABEL})


def max_tokens_reply():
    # a cut-off reply can hold a half-written tool call; the server must not forward it
    return _reply([{"type": "text", "text": "[%s] cut off" % LABEL},
                   {"type": "tool_use", "id": "toolu_fixture_cut", "name": "queryAt", "input": {"x": 1}}], "max_tokens")
