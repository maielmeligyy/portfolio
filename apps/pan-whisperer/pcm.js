// Batch 128-sample Web Audio blocks and leave the output silent.
class PCM extends AudioWorkletProcessor {
  constructor(){
    super();
    this.block=new Float32Array(2048);
    this.index=0;
  }
  process(inputs){
    const channel=inputs[0]?.[0];
    if(channel) for(const value of channel){
      this.block[this.index++]=value;
      if(this.index===this.block.length){
        this.port.postMessage(this.block);
        this.index=0;
      }
    }
    return true;
  }
}
registerProcessor('pcm',PCM);
