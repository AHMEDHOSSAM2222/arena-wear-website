import test from 'node:test'
import assert from 'node:assert/strict'
import {frontPose,samplePose,drape} from '../lib/try-on.js'

const detect=(...people)=>frontPose(people,1086,1448)
test('the preview detects a single complete pose with correctly scaled joints',()=>{
  const pose=detect(samplePose)
  assert.equal(pose.span,406)
  assert.equal(pose.shoulder,464)
  assert.equal(detect(),null)
  assert.equal(detect(samplePose,samplePose),null)
})
test('rejects cropped, crossed or unreliable joints before rendering',()=>{
  for(const [index,patch] of [[0,null],[11,{visibility:0}],[16,{y:1.3}],[15,{x:.1}],[13,{y:.2}],[23,{x:NaN}]]){
    const person=samplePose.slice()
    person[index]=patch && {...person[index],...patch}
    assert.equal(detect(person),null)
  }
})
test('both fits produce finite placement at either adjustment limit',()=>{
  let bands=0
  const ctx={
    clearRect(){bands=0},resetTransform(){},
    setTransform(...matrix){assert.ok(matrix.every(Number.isFinite))},
    drawImage(_, ...rects){assert.ok(rects.every(Number.isFinite));bands++}
  }
  for(const loose of [false,true])for(const offset of [-.18,.18]){
    drape({getContext:()=>ctx},null,detect(samplePose),{loose,scale:1+offset,offset})
    assert.ok(bands>=1254)
  }
})
