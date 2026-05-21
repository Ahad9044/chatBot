from langchain_core.messages import AIMessage

from agent.state import State


class ChatbotWithToolNode:
    def __init__(self, model):
        self.llm = model

    def create_chatbot(self, tools):
        llm_with_tools = self.llm.bind_tools(tools)

        def chatbot_node(state: State):
            response = llm_with_tools.invoke(state["messages"])
            if not isinstance(response, AIMessage):
                response = AIMessage(content=str(response))
            return {"messages": [response]}

        return chatbot_node
