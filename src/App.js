import mqtt from 'mqtt';
import { useEffect, useRef, useState } from 'react';
import { Col, Divider, Row, Button, Form, Input, Flex } from 'antd';
import './App.css';

const sessionId = 'abcdefg';

const defaultFormValues = {
  deviceId: "22125719601",
  mqttHost: "ws://zxs-cs.netbodycamera.com:8083/mqtt",
  mqttUser: "dev1",
  mqttPassword: "dev1"
}

const App = () => {
  const [form] = Form.useForm();

  const clientRef = useRef(null);
  const localPeer = useRef(null);
  const remoteVideoRef = useRef(null);
  const dataRef = useRef(null)
  
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    return () => {
      stop();
    };
  }, [])

  const sendPing = () => {
    const msg = {
      sub: 'ping',
      id: dataRef.current.id,
      reply: dataRef.current.replyTopic
    };
    clientRef.current.publish(dataRef.current.deviceTopic, JSON.stringify(msg));
  };

  const sendCall = (deviceTopic) => {
    const msg = {
      sub: 'call',
      id: dataRef.current.id,
      reply: dataRef.current.replyTopic
    };
    clientRef.current.publish(deviceTopic, JSON.stringify(msg));
  };

  const handleOffer = async (offer, deviceTopic) => {
    const iceServers = [
      { urls: "stun:120.26.124.232:3478" },
      { 
        urls: 'turn:120.26.124.232:3478',
        username: 'webrtc-1',
        credential: 'A7mKp2L9xQ4Zn3T8',
        credentialType: 'password'
      }
    ]
    const peer = new RTCPeerConnection({
      iceServers
    });
    localPeer.current = peer;

    peer.ontrack = (event) => {
      remoteVideoRef.current.srcObject = event.streams[0];
    };

    peer.onicecandidate = (event) => {
      if (event.candidate) {
        const candidateMsg = {
          sub: 'candidate',
          id: dataRef.current.id,
          reply: dataRef.current.replyTopic,
          params: event.candidate
        };
        clientRef.current.publish(deviceTopic, JSON.stringify(candidateMsg));
      }
    };

    await peer.setRemoteDescription(new RTCSessionDescription(offer));
    const answer = await peer.createAnswer();
    console.log('createAnswer: ', answer);
    await peer.setLocalDescription(answer);

    const sdpMsg = {
      sub: 'sdp',
      id: dataRef.current.id,
      reply: dataRef.current.replyTopic,
      params: answer
    };
    clientRef.current.publish(deviceTopic, JSON.stringify(sdpMsg));

    setConnected(true);
  };

  const handleCandidate = async (data) => {
    if (localPeer.current && data.candidate) {
      try {
        await localPeer.current.addIceCandidate(data);
      } catch (err) {
        console.error('Failed to add ICE candidate:', err);
      }
    }
  };

  const sendBye = () => {
    if (!dataRef.current) return;
    const msg = {
      sub: 'bye',
      id: dataRef.current.id,
      reply: dataRef.current.replyTopic
    };
    clientRef.current.publish(dataRef.current.deviceTopic, JSON.stringify(msg));
    localPeer.current?.close();
    setConnected(false)
  };

  const onFinish = (values) => {
    if (values.deviceId && values.mqttHost && values.mqttUser && values.mqttPassword && !clientRef.current) {
      const options = {
        username: values.mqttUser,
        password: values.mqttPassword
      };
      const mqttClient = mqtt.connect(values.mqttHost, options);
      clientRef.current = mqttClient

      const replyTopic = `user/${values.mqttUser}/${sessionId}/webrtc/v1`;

      const deviceTopic = `device/${values.deviceId}/webrtc/v1`;

      const randomStr = Math.random().toString(36).substring(2, 10);
      const id = `user,dev1,web,${randomStr}`;

      const data = {
        replyTopic,
        subscribeTopic: replyTopic,
        deviceTopic,
        id
      }
      dataRef.current = data

      mqttClient.on('connect', () => {
        console.log('MQTT connected');
        mqttClient.subscribe(replyTopic);
        sendPing();
      });

      mqttClient.on('message', async (topic, message) => {
        const payload = JSON.parse(message.toString());
        console.log('Received message:', payload);
        if (payload.sub === 'pong') {
          sendCall(payload.reply);
        } else if (payload.sub === 'sdp' && payload.data?.type === 'offer') {
          await handleOffer(payload.data, payload.reply);
        } else if (payload.sub === 'candidate') {
          await handleCandidate(payload.data);
        }
      });
    }
  }

  const submitForm = () => {
    form.submit();
  }

  const stop = () => {
    if (clientRef.current) {
      sendBye();
      clientRef.current.end();
      clientRef.current = null;
      dataRef.current = null;
    }
  }

  return (
    <>
      <Row gutter={16} style={{ padding: '0 20px' }}>
        <Col className="gutter-row" span={6}>
          <Form 
            form={form}
            layout='vertical'
            initialValues={defaultFormValues}
            onFinish={onFinish}
          >
            <Divider orientation="left">Device Information</Divider>
            <Form.Item label="Device ID" name="deviceId">
              <Input placeholder="input Device ID" />
            </Form.Item>
            <Divider orientation="left">MQTT Server</Divider>
            <Form.Item label="MQTT Host" name="mqttHost">
              <Input placeholder="input MQTT Host" />
            </Form.Item>
            <Form.Item label="MQTT User" name="mqttUser">
              <Input placeholder="input MQTT User" />
            </Form.Item>
            <Form.Item label="MQTT Password" name="mqttPassword">
              <Input placeholder="input MQTT Password" />
            </Form.Item>
          </Form>
          <Form.Item>
            <Flex gap="small" wrap>
              <Button type="primary" onClick={submitForm} disabled={connected}>
                Play
              </Button>
              <Button danger onClick={stop}>
                Stop
              </Button>
            </Flex>
          </Form.Item>
        </Col>
        <Col className="gutter-row" span={18}>
          <div className='cam-preview'>
            <video className='player' ref={remoteVideoRef} autoPlay playsInline controls muted={true} />
          </div>
        </Col>
      </Row>
    </>
  );
};

export default App;