// import {
//   ConnectedSocket,
//   MessageBody,
//   OnGatewayDisconnect,
//   SubscribeMessage,
//   WebSocketGateway,
//   WebSocketServer,
// } from '@nestjs/websockets';
// import { Server, Socket } from 'socket.io';
// import { BodyRecognition, createBodyRecognition } from './BodyRecognition.js';
// import { BodyRecognitionOptions } from './BodyRecognition.types.js';
// import { merge } from '@igrajs/core/merge.js';

// const SERVER_OPTIONS: BodyRecognitionOptions = {
//   useServer: false,
// };

// @WebSocketGateway({
//   path: '/body',
//   cors: {
//     origin: '*',
//     allowCredentials: true,
//   },
// })
// export default class BodyRecognitionGateway implements OnGatewayDisconnect {
//   @WebSocketServer()
//   server: Server;
//   bodyRecognition: BodyRecognition;

//   handleDisconnect() {
//     if (this.bodyRecognition) this.bodyRecognition.dispose();
//   }

//   @SubscribeMessage('init')
//   async init(
//     @ConnectedSocket() socket: Socket,
//     @MessageBody() options: BodyRecognitionOptions,
//   ) {
//     this.bodyRecognition = await createBodyRecognition(
//       merge(options, SERVER_OPTIONS),
//     );

//     this.bodyRecognition.onDataUpdated.subscribe(() => {
//       this.server.to('body').emit('update', this.bodyRecognition.data);
//     });

//     socket.join('body');
//   }
// }
