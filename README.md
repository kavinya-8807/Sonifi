# SONIFI – Text Communication Using Sound

SONIFI is a project developed to understand and implement communication between two laptops using audio signals. The main idea is to transfer text messages through sound instead of using traditional communication methods such as Wi-Fi or Bluetooth.

The project uses JavaScript to convert text into binary data and transmit it using different sound frequencies. At the receiving end, the audio signals are captured through a microphone and converted back into the original text.

## Features
- Converts text messages into binary format.
- Uses different audio frequencies to represent binary 0s and 1s.
- Sends data through the laptop speaker.
- Receives audio signals through the laptop microphone.
- Decodes the received signals to retrieve the original message.
- Provides separate sender and receiver interfaces.

## Technologies Used
- HTML
- CSS
- JavaScript
- Web Audio API

## Working
1. The sender enters a text message.
2. The message is converted into binary data.
3. Each binary bit is represented using a specific audio frequency.
4. The audio signals are played through the sender laptop's speaker.
5. The receiver laptop captures these signals using its microphone.
6. The frequencies are detected and converted back into binary data.
7. The original message is displayed on the receiver side.

## Testing
The project has been tested using two separate laptops, with one laptop acting as the sender and the other as the receiver. The built-in speakers and microphones were used for communication.

## Project Structure
```text
Sonifi/
├── index.html
├── style.css
└── js/
    ├── protocol.js
    ├── sender.js
    └── receiver.js
```

## Future Improvements
- Adding an option to transfer images.
- Improving the reliability of audio transmission.
- Exploring additional error detection techniques.
