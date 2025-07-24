import mqtt from 'mqtt';

// const options = {
//   username: 'dev1',
//   password: 'dev1'
// };

// const client = mqtt.connect('ws://zxs-cs.netbodycamera.com:8083/mqtt', options);

const options = {
  username: 'admin',
  password: 'Elcom@123'
};
const client = mqtt.connect('ws://103.21.151.183:9001/mqtt', options);

export default client;