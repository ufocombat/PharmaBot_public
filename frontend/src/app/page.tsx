import MainLayout from '@/components/layout/MainLayout'
import ChatContainer from '@/components/chat/ChatContainer'
import { ChatProvider } from '@/context/ChatContext'

export default function Home() {
  return (
    <ChatProvider>
      <MainLayout>
        <ChatContainer />
      </MainLayout>
    </ChatProvider>
  )
}
